import type {NextRequest} from 'next/server';
import {randomUUID} from 'node:crypto';
import {bulk108NewsletterEdit} from '@/lib/localBulk108Contracts';
import {newslettersQaGate} from '@/lib/localBulk145Newsletters';
import {isolatedWrite,multipart,positive,Rejected,reply,rows,write} from '@/lib/isolatedUploadTransaction';

export function uploadNewsletter(req:NextRequest,parent:number|null){
  const denied=newslettersQaGate(req);
  if(denied)return denied;
  return isolatedWrite(req,async(c,media)=>{
    const {fields,images}=await multipart(req,parent===null?['title','subject','description','user_type']:[],'files',10,2*1024*1024);
    let id=parent;
    const ids:number[]=[];
    if(id===null){
      const type=positive(fields.user_type);
      const body=bulk108NewsletterEdit({...fields,user_type:type});
      if(!body?.title||!body.subject||!body.description)throw new Rejected('Title, subject, description and audience are required.');
      if(!(await rows(c,'SELECT user_category_id FROM user_category WHERE user_category_id=? AND status=1 LOCK IN SHARE MODE',[type])).length)
        throw new Rejected('Invalid newsletter audience.',422);
      const result=await write(c,`INSERT INTO news_latters
        (uuid,title,subject,description,user_type,attachment,ip_address,country,location,history_type,is_delete,created_at,updated_at)
        VALUES (?,?,?,?,?,'','','','',0,0,NOW(),NOW())`,[randomUUID(),body.title,body.subject,body.description,type]);
      id=result.insertId;
    }else{
      // Serialize appends to the same comma-separated attachment list.
      const [row]=await rows(c,'SELECT attachment FROM news_latters WHERE newsletter_id=? AND is_delete=0 FOR UPDATE',[id]);
      if(!row)throw new Rejected('Newsletter not found.',404);
      if(row.attachment){
        if(!/^[1-9]\d*(,[1-9]\d*)*$/.test(row.attachment))throw new Rejected('Invalid existing attachments.',409);
        ids.push(...String(row.attachment).split(',').map(positive));
        if(new Set(ids).size!==ids.length)throw new Rejected('Duplicate existing attachments.',409);
      }
    }
    if(ids.length+images.length>40)throw new Rejected('Newsletter attachment limit exceeded.',409);
    if(ids.length){
      const linked=await rows(c,'SELECT upload_image_id FROM upload_images WHERE upload_image_id IN ('+ids.map(()=>'?').join(',')+') LOCK IN SHARE MODE',ids);
      if(linked.length!==ids.length)throw new Rejected('Missing existing attachment.',409);
    }
    const added=[];
    for(const image of images)added.push(await media.save(c,'newsletters',image));
    ids.push(...added.map(x=>x.id));
    await write(c,'UPDATE news_latters SET attachment=?,updated_at=NOW() WHERE newsletter_id=?',[ids.join(','),id]);
    const [record]=await rows(c,'SELECT newsletter_id AS id,uuid,title,subject,description,user_type,attachment FROM news_latters WHERE newsletter_id=?',[id]);
    return reply({message:parent===null?'Newsletter created':'Images added successfully',id,item:record,newsletters:record,images:added},parent===null?201:200);
  });
}
