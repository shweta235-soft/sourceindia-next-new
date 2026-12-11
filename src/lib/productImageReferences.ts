// Both product deletion paths must preserve media linked outside products.
export const productImageReferences = [
   ['categories','cat_file_id'],['categories','stock_file_id'],
   ['applications','cat_file_id'],['applications','stock_file_id'],
   ['sub_categories','file_id'],['item_category','file_id'],['item_subcategory','file_id'],['items','file_id'],
   ['company_info','company_logo'],['company_info','sample_file_id'],['company_info','company_sample_ppt_file'],['company_info','company_video'],
   ['users','file_id'],['users','company_file_id'],['testimonials','file_id'],['home_banners','file_id'],
   ['core_activities','file_id'],['interest_categories','file_id'],['knowledge_centers','file_id'],
   ['sponsored_companies','file_id'],['pli_other_companies','company_logo'],
] as const;
