import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';

// Check the saved snapshot independently of the application's resolver.
export async function checkEnquiryCategories(s,url,body,auth,saved){
 const f=s.fixtures,seed=s.seedFixture;
 const sql=async(q,args=[])=>(await s.db.execute(q,args))[0];
 const [expected]=await sql(`SELECT c.name category_name,sc.name sub_category_name
   FROM categories c JOIN sub_categories sc ON sc.category=c.category_id
   WHERE c.category_id=? AND sc.sub_category_id=?`,[f.category,f.subcategory]);
 assert.ok(expected);
 function check(row,sub){
   assert.equal(String(row.category),String(f.category));
   assert.equal(row.category_name,expected.category_name);
   assert.equal(String(row.sub_category),sub?String(f.subcategory):'');
   assert.equal(row.sub_category_name,sub?expected.sub_category_name:'');
 }
 check(saved,true);
 const label=randomUUID();
 const extra=await seed('categories',{name:label,slug:label});
 const product=await seed('products',{user_id:f.seller,company_id:f.sellerCompany,title:label,slug:label,
   category:extra,sub_category:f.subcategory,is_approve:1,description:'QA mapping',quantity:1});
 const submit=(id=product,company=f.sellerCompany)=>s.request('POST',url,{
   ...body,product_id:id,enq_company_id:company,description:randomUUID(),category:extra,sub_category:999999,
   category_name:'Invalid client value',sub_category_name:'Invalid client value'
 },auth);
 const state=async()=>({
   messages:s.smtp.messages.length,
   counts:await sql('SELECT (SELECT COUNT(*) FROM enquiries) e,(SELECT COUNT(*) FROM enquiry_users) eu,(SELECT COUNT(*) FROM enquiry_messages) em,(SELECT COUNT(*) FROM user_messages) um'),
   buyer:await sql('SELECT u.fname,u.mobile,ci.organization_name,ci.organization_slug FROM users u JOIN company_info ci ON ci.company_id=u.company_id WHERE u.user_id=?',[body.userId])
 });
 const before=await state();
 assert.equal((await submit()).status,422,'Wrong subcategory parent');
 assert.equal((await submit(product,f.buyerCompany)).status,422,'Wrong seller company');
 await sql('UPDATE products SET sub_category=0 WHERE product_id=?',[product]);
 await sql('UPDATE categories SET status=0 WHERE category_id=?',[extra]);
 assert.equal((await submit()).status,422,'Inactive category');
 await sql('UPDATE products SET category=?,sub_category=999999999 WHERE product_id=?',[f.category,product]);
 assert.equal((await submit()).status,422,'Missing subcategory');
 await sql('UPDATE products SET category=0,sub_category=0 WHERE product_id=?',[product]);
 assert.equal((await submit()).status,422,'No product mapping');
 assert.deepEqual(await state(),before,'Rejected requests must preserve buyer details, enquiries and mail');
 for(const sub of [false,true]){
   await sql('UPDATE products SET category=?,sub_category=? WHERE product_id=?',[sub?0:f.category,sub?f.subcategory:0,product]);
   const result=await submit();
   assert.equal(result.status,200);
   assert.ok(!result.data.qa_notification_failures);
   const rows=await sql('SELECT category,sub_category,category_name,sub_category_name FROM enquiries WHERE enquiry_number=?',[result.data.enquiry_number]);
   assert.equal(rows.length,1);
   check(rows[0],sub);
 }
}
