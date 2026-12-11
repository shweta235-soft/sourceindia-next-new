import type {NextRequest} from 'next/server';
import type {PoolConnection} from 'mysql2/promise';
import {randomUUID} from 'node:crypto';
import {join} from 'node:path';
import {categoryDetail} from '@/lib/localBulk174Categories';
import {productImageReferences} from '@/lib/productImageReferences';
import {syncKeyword} from '@/lib/itemMainKeyword';
import {folder,isolatedWrite,multipart,positive,Rejected,reply,rows,write} from '@/lib/isolatedUploadTransaction';

const taxonomy=[
  ['categories','category_id','Category'],
  ['sub_categories','sub_category_id','Sub Category'],
  ['item_category','item_category_id','Item Category'],
  ['item_subcategory','item_subcategory_id','Item Sub Category']
] as const;
function slug(name:string){
  const value=name.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  if(!value||value.length>255)throw new Rejected('A valid catalogue slug is required.');
  return value;
}
async function conflict(c:PoolConnection,name:string,categoryId?:number){
  const source=categoryId?'Category':'Item Sub Category';
  for(const [table,key,label] of taxonomy){
    const omit=table==='categories'&&categoryId;
    const found=await rows(c,'SELECT '+key+' FROM '+table+' WHERE is_delete=0 AND LOWER(TRIM(name))=LOWER(?)'+
      (omit?' AND category_id<>?':'')+' LIMIT 1 FOR UPDATE',omit?[name,omit]:[name]);
    if(!found.length)continue;
    await write(c,'INSERT INTO category_conflict_logs (uuid,source_module,conflict_module,conflict_flow,conflict_name,created_at,updated_at) VALUES (?,?,?,?,?,NOW(),NOW())',
      [randomUUID(),source,label,taxonomy.map(x=>x[2]).join(' | '),name]);
    return reply({error:source+' name already exists. Please check logs.'},400);
  }
  return null;
}
export async function renameCategory(req:NextRequest,id:number,data:Record<string,unknown>){
  const name=String(data.name).trim();
  const result=await isolatedWrite(req,async c=>{
    const [current]=await rows(c,'SELECT status,top_category FROM categories WHERE category_id=? FOR UPDATE',[id]);
    if(!current)throw new Rejected('Category not found.',404);
    const duplicate=await conflict(c,name,id);
    if(duplicate)return duplicate;
    const next=slug(name);
    if((await rows(c,'SELECT category_id FROM categories WHERE slug=? AND category_id<>? LIMIT 1 FOR UPDATE',[next,id])).length)
      throw new Rejected('Category slug already in use.',409);
    await write(c,'UPDATE categories SET name=?,slug=?,status=?,top_category=?,updated_at=NOW() WHERE category_id=?',
      [name,next,Number(data.status??current.status),Number(data.top_category??current.top_category),id]);
    return reply({updated:true});
  });
  if(!result.ok)return result;
  const detail=await categoryDetail(String(id));
  return detail.ok?reply({message:'Category updated successfully',category:await detail.json()}):detail;
}

export function deleteCategory(req:NextRequest,id:number){
  return isolatedWrite(req,async(c,media)=>{
    const [category]=await rows(c,'SELECT cat_file_id,stock_file_id FROM categories WHERE category_id=? FOR UPDATE',[id]);
    if(!category)throw new Rejected('Category not found.',404);
    if(Number(category.stock_file_id)>0)throw new Rejected('Stock image requires separate review.',409);
    for(const [table,column] of [['sub_categories','category'],['item_category','category_id'],['item_subcategory','category_id'],
      ['items','category_id'],['products','category'],['demo_products','category'],['seller_categories','category_id'],['enquiries','category']]){
      if((await rows(c,'SELECT 1 FROM '+table+' WHERE '+column+'=? LIMIT 1 FOR UPDATE',[id])).length)
        throw new Rejected('Category has linked records.',409);
    }
    const imageId=Number(category.cat_file_id);
    if(imageId>0){
      const [image]=await rows(c,'SELECT uuid,file FROM upload_images WHERE upload_image_id=? FOR UPDATE',[imageId]);
      const match=/^upload\/category\/([a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12})\.(png|jpg|webp)$/.exec(image?.file??'');
      if(!match||image.uuid!==match[1])throw new Rejected('Category image ownership cannot be verified.',409);
      const shared=async(sql:string,args:(string|number)[])=>{
        if((await rows(c,'SELECT 1 FROM '+sql+' LIMIT 1 FOR UPDATE',args)).length)
          throw new Rejected('Category image is shared.',409);
      };
      await shared('upload_images WHERE file=? AND upload_image_id<>?',[image.file,imageId]);
      for(const [table,column] of productImageReferences){
        const own=table==='categories'&&column==='cat_file_id';
        await shared(table+' WHERE '+column+'=?'+(own?' AND category_id<>?':''),own?[imageId,id]:[imageId]);
      }
      await shared("products WHERE file_id=? OR FIND_IN_SET(?,REPLACE(file_ids,' ',''))",[imageId,imageId]);
      for(const table of ['news_latters','tickets','ticket_replies'])
        await shared(table+" WHERE FIND_IN_SET(?,REPLACE(attachment,' ',''))",[imageId]);
      await shared('seo_pages WHERE meta_image=? OR meta_image=?',[String(imageId),image.file]);
      await media.stage(join(await folder('public','upload','category'),match[1]+'.'+match[2]));
      await write(c,'DELETE FROM upload_images WHERE upload_image_id=?',[imageId]);
    }
    await write(c,'DELETE FROM categories WHERE category_id=?',[id]);
    return reply({message:'Category deleted successfully'});
  });
}

export function createCatalogueEntry(req:NextRequest,item:boolean){
  return isolatedWrite(req,async(c,media)=>{
    const keys=['category_id','subcategory_id','item_category_id'];
    if(item)keys.push('item_sub_category_id');
    const {fields,images}=await multipart(req,['name','status',...keys],'file',1,4*1024*1024);
    const name=fields.name;
    if(!name||name.length>190||/[\x00-\x1f]/.test(name)||!['0','1'].includes(fields.status))throw new Rejected('Invalid name or status.');
    const ids=keys.map(k=>positive(fields[k])),status=Number(fields.status),next=slug(name);
    const labels:Record<string,string>={};
    const parents=[[],['category'],['category_id','subcategory_id'],['category_id','subcategory_id','item_category_id']];
    for(let i=0;i<ids.length;i++){
      const [table,key]=taxonomy[i];
      const where=[key,...parents[i]].map(k=>k+'=?').join(' AND ');
      const [parent]=await rows(c,'SELECT name FROM '+table+' WHERE is_delete=0 AND '+where+' FOR UPDATE',[ids[i],...ids.slice(0,i)]);
      if(!parent)throw new Rejected('Missing or mismatched catalogue parent.',422);
      labels[['category_name','subcategory_name','itemcategory_name','item_subcategory_name'][i]]=parent.name;
    }
    if(!item){
      const duplicate=await conflict(c,name);
      if(duplicate)return duplicate;
    }
    const table=item?'items':'item_subcategory',pk=item?'item_id':'item_subcategory_id';
    if((await rows(c,'SELECT 1 FROM '+table+' WHERE slug=? OR LOWER(TRIM(name))=LOWER(?) LIMIT 1 FOR UPDATE',[next,name])).length)
      throw new Rejected('Name or slug already in use.',409);
    const image=await media.save(c,item?'items':'item_sub_category',images[0]);
    const values=[randomUUID(),name,next,status,image.id,...ids];
    const inserted=await write(c,'INSERT INTO '+table+' (uuid,name,slug,status,file_id,'+keys.join(',')+',is_delete,created_at,updated_at) VALUES ('+
      values.map(()=>'?').join(',')+',0,NOW(),NOW())',values);
    const id=inserted.insertId;
    const [row]=await rows(c,'SELECT * FROM '+table+' WHERE '+pk+'=?',[id]);
    const record={...row,...labels,id,file_name:image.file};
    if(item)return reply({message:'Item created',items:record},201);
    await syncKeyword(c,id,name,status);
    const [productKeyword]=await rows(c,'SELECT product_keyword_id AS id,item_subcategory_id,name,status,is_main FROM product_keywords WHERE item_subcategory_id=? AND is_main=1',[id]);
    if(!productKeyword)throw Error('Missing main keyword');
    return reply({message:'Item Sub Category and Product Keyword created',itemSubCategory:record,productKeyword},201);
  });
}
