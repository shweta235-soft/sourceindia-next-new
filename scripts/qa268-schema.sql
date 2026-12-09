CREATE TABLE `activities` (
  `activity_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `coreactivity` int(11) NOT NULL DEFAULT 0,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `admins` (
  `admin_id` bigint(20) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `email_verified_at` timestamp NULL DEFAULT NULL,
  `password` varchar(255) NOT NULL,
  `postcode` int(11) NOT NULL,
  `role` int(11) NOT NULL,
  `mobile` varchar(255) NOT NULL,
  `address` varchar(255) NOT NULL,
  `remember_token` varchar(100) DEFAULT NULL,
  `state` int(11) NOT NULL,
  `country` varchar(255) NOT NULL,
  `is_seller` int(11) NOT NULL,
  `about` text NOT NULL,
  `status` int(11) NOT NULL,
  `ticket_category` int(11) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `applications` (
  `application_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `cat_file_id` int(11) DEFAULT 0,
  `stock_file_id` int(11) DEFAULT NULL,
  `prefix` varchar(255) DEFAULT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `top_category` int(11) NOT NULL DEFAULT 0,
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `buyerenquiry` (
  `buyerenquiry_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `reciever_id` int(11) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `message` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `buyerinterests` (
  `buyerinterest_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `buyer_id` int(11) NOT NULL,
  `core_activity_id` int(11) NOT NULL,
  `activity_id` int(11) NOT NULL,
  `created_at` varchar(255) NOT NULL,
  `updated_at` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

CREATE TABLE `buyer_sourcing_interests` (
  `buyer_sourcing_interest_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `item_category_id` int(11) NOT NULL,
  `item_subcategory_id` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `categories` (
  `category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `cat_file_id` int(11) DEFAULT 0,
  `stock_file_id` int(11) DEFAULT NULL,
  `prefix` varchar(255) DEFAULT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `top_category` int(11) NOT NULL DEFAULT 0,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `is_other` int(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `category_conflict_logs` (
  `category_conflict_log_id` int(11) NOT NULL,
  `uuid` char(36) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `source_module` varchar(255) NOT NULL,
  `conflict_module` varchar(255) NOT NULL,
  `conflict_flow` varchar(255) NOT NULL,
  `conflict_name` varchar(255) NOT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `cities` (
  `city_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(30) NOT NULL,
  `state_id` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `colors` (
  `color_id` int(11) NOT NULL,
  `uuid` char(36) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `title` varchar(255) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `company_info` (
  `company_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `organization_name` varchar(255) DEFAULT NULL,
  `organization_slug` varchar(255) DEFAULT NULL,
  `email_verified_at` timestamp NULL DEFAULT current_timestamp(),
  `remember_token` varchar(100) DEFAULT NULL,
  `postcode` varchar(255) DEFAULT NULL,
  `role` varchar(255) DEFAULT NULL,
  `user_type` int(11) NOT NULL DEFAULT 0,
  `membership_plan` varchar(255) DEFAULT NULL,
  `brief_company` longtext DEFAULT NULL,
  `callin_pin` int(11) DEFAULT NULL,
  `core_activity` varchar(255) DEFAULT NULL,
  `activity` varchar(255) DEFAULT NULL,
  `nature_business` varchar(255) DEFAULT NULL,
  `designation` varchar(255) DEFAULT NULL,
  `type` int(11) DEFAULT NULL,
  `company_location` text DEFAULT NULL,
  `contact_person` varchar(255) DEFAULT NULL,
  `company_phone` varchar(15) DEFAULT NULL,
  `company_website` varchar(255) DEFAULT NULL,
  `company_email` varchar(255) DEFAULT NULL,
  `company_logo` int(11) DEFAULT NULL,
  `is_verified` int(11) NOT NULL DEFAULT 0,
  `is_star_seller` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `featured_company` int(11) NOT NULL DEFAULT 0,
  `company_meta_title` varchar(255) DEFAULT NULL,
  `sample_file_id` int(11) DEFAULT NULL,
  `organizations_product_description` longtext DEFAULT NULL,
  `organization_quality_certification` varchar(255) DEFAULT NULL,
  `company_sample_ppt_file` int(11) DEFAULT NULL,
  `company_video` int(11) DEFAULT NULL,
  `company_video_second` varchar(255) DEFAULT NULL,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `is_company` varchar(255) DEFAULT NULL,
  `is_pli` int(11) DEFAULT NULL,
  `user_category` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `contacts` (
  `contact_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `fname` varchar(255) NOT NULL,
  `lname` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `message` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `core_activities` (
  `core_activity_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `color` varchar(255) DEFAULT NULL,
  `file_id` int(11) DEFAULT 0,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `countries` (
  `country_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `sortname` varchar(3) NOT NULL,
  `name` varchar(150) NOT NULL,
  `phonecode` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

CREATE TABLE `demo_products` (
  `product_id` int(11) NOT NULL,
  `category` int(11) NOT NULL DEFAULT 0,
  `sub_category` int(11) DEFAULT NULL,
  `item_category_id` int(11) DEFAULT 0,
  `item_subcategory_id` int(11) DEFAULT 0,
  `item_id` int(11) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `designations` (
  `designation_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `emails` (
  `email_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `email_for` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `subject` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_seller_direct` int(11) NOT NULL,
  `message` longblob NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `email_verifies` (
  `email_verify_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `otp` varchar(255) DEFAULT NULL,
  `is_verify` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `enquiries` (
  `enquiry_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `enquiry_number` varchar(255) DEFAULT NULL,
  `type` int(11) NOT NULL DEFAULT 0 COMMENT '0 = public,1 = product,2 = company,3 = admin',
  `company_id` int(11) NOT NULL DEFAULT 0,
  `user_id` int(11) DEFAULT 0,
  `buyer_company_id` int(11) NOT NULL DEFAULT 0,
  `quantity` int(11) NOT NULL DEFAULT 0,
  `description` text DEFAULT NULL,
  `category` varchar(255) DEFAULT NULL,
  `sub_category` varchar(255) DEFAULT NULL,
  `category_name` varchar(255) DEFAULT NULL,
  `sub_category_name` varchar(255) DEFAULT NULL,
  `status` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `name` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `company` varchar(255) DEFAULT NULL,
  `is_approve` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `enquiry_messages` (
  `enquiry_message_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `enquiry_id` int(11) DEFAULT NULL,
  `buyer_company_id` int(11) NOT NULL,
  `seller_company_id` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `enquiry_track` (
  `enquiry_track_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `company_id` int(11) DEFAULT NULL,
  `product_id` int(11) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `enquiry_users` (
  `enquiry_user_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `company_id` int(11) NOT NULL,
  `product_id` int(11) DEFAULT NULL,
  `enquiry_id` int(11) DEFAULT NULL,
  `product_name` varchar(255) DEFAULT NULL,
  `enquiry_status` int(11) NOT NULL DEFAULT 0,
  `shortlist` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `failed_jobs` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `uuid` varchar(255) NOT NULL,
  `connection` text NOT NULL,
  `queue` text NOT NULL,
  `payload` longtext NOT NULL,
  `exception` longtext NOT NULL,
  `failed_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `faqcategories` (
  `faqcategory_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `faqs` (
  `faq_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `category` int(11) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `front_menu` (
  `front_menu_id` int(11) NOT NULL,
  `uuid` char(36) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `parent_id` int(11) NOT NULL DEFAULT 0,
  `name` varchar(255) NOT NULL,
  `link` text NOT NULL,
  `is_show` int(11) NOT NULL,
  `status` int(11) NOT NULL,
  `type` int(11) NOT NULL COMMENT '1 = Header, 2 = Footer',
  `position` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `home_banners` (
  `home_banner_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `sub_title` varchar(255) DEFAULT NULL,
  `description` text DEFAULT NULL,
  `button_text` varchar(255) DEFAULT NULL,
  `button_url` varchar(255) DEFAULT NULL,
  `file_id` int(11) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `home_settings` (
  `home_setting_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `page` varchar(255) NOT NULL,
  `section` varchar(255) NOT NULL,
  `meta_key` varchar(255) NOT NULL,
  `meta_value` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `interest_categories` (
  `interest_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `color` varchar(255) DEFAULT NULL,
  `file_id` int(11) DEFAULT 0,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `interest_sub_categories` (
  `interest_sub_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `interest_category_id` int(11) NOT NULL DEFAULT 0,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `items` (
  `item_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `file_id` int(11) DEFAULT 0,
  `item_category_id` int(11) NOT NULL,
  `item_sub_category_id` int(11) NOT NULL,
  `category_id` int(11) NOT NULL,
  `subcategory_id` int(11) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1 COMMENT '1 = Active, 0 = Inactive',
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `item_category` (
  `item_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `file_id` int(11) DEFAULT 0,
  `category_id` int(11) NOT NULL,
  `subcategory_id` int(11) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1 COMMENT '1 = Active, 0 = Inactive',
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `item_subcategory` (
  `item_subcategory_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `file_id` int(11) DEFAULT 0,
  `item_category_id` int(11) NOT NULL,
  `category_id` int(11) NOT NULL,
  `subcategory_id` int(11) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1 COMMENT '1 = Active, 0 = Inactive',
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `knowledge_centers` (
  `knowledge_center_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `file_id` int(11) DEFAULT 0,
  `video_url` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `mail_master` (
  `mail_master_id` int(11) NOT NULL,
  `code` varchar(255) NOT NULL,
  `list` varchar(255) NOT NULL,
  `type` varchar(255) NOT NULL,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `membership_details` (
  `membership_detail_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `company_id` int(11) NOT NULL,
  `plan_id` int(11) NOT NULL,
  `user` int(11) NOT NULL,
  `used_user` int(11) NOT NULL,
  `remaining_user` int(11) NOT NULL,
  `category` int(11) NOT NULL,
  `used_category` int(11) NOT NULL,
  `remaining_category` int(11) NOT NULL,
  `product` int(11) NOT NULL DEFAULT 0,
  `used_product` int(11) NOT NULL DEFAULT 0,
  `remaining_product` int(11) NOT NULL DEFAULT 0,
  `core_activity` int(11) NOT NULL DEFAULT 0,
  `used_core_activity` int(11) NOT NULL DEFAULT 0,
  `remaining_core_activity` int(11) NOT NULL DEFAULT 0,
  `start_date` varchar(255) NOT NULL,
  `end_date` varchar(255) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `membership_plans` (
  `membership_plan_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `sub_title` varchar(255) DEFAULT NULL,
  `status` int(11) NOT NULL,
  `price` int(11) NOT NULL,
  `free` int(11) DEFAULT NULL,
  `user` int(11) NOT NULL,
  `enquiries` int(11) NOT NULL,
  `category` int(11) NOT NULL,
  `product` int(11) NOT NULL,
  `is_default` int(11) DEFAULT NULL,
  `expire_days` int(11) NOT NULL DEFAULT 365 COMMENT 'No of days after it plan has been expire',
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `elcina_plan` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `member_roles` (
  `member_role_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `migrations` (
  `id` int(10) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `migration` varchar(255) NOT NULL,
  `batch` int(11) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `nature_businesses` (
  `nature_business_id` int(11) NOT NULL,
  `uuid` char(36) CHARACTER SET latin1 COLLATE latin1_bin NOT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `news_latters` (
  `newsletter_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `subject` varchar(255) NOT NULL,
  `description` longtext NOT NULL,
  `user_type` int(11) DEFAULT NULL,
  `ip_address` text NOT NULL,
  `country` varchar(255) NOT NULL,
  `location` text NOT NULL,
  `history_type` int(11) NOT NULL DEFAULT 0,
  `city` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `attachment` text DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `news_latter_histories` (
  `news_latter_history_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` varchar(255) NOT NULL,
  `newsLatter_id` varchar(255) NOT NULL,
  `created_at` varchar(255) NOT NULL,
  `is_mail` int(11) NOT NULL DEFAULT 0,
  `code` varchar(255) DEFAULT NULL,
  `email_view_count` int(11) NOT NULL DEFAULT 0,
  `updated_at` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `open_enquiryemails` (
  `open_enquiryemail_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `open_enquiry_id` varchar(255) NOT NULL,
  `user_id` varchar(255) NOT NULL,
  `created_at` varchar(255) NOT NULL,
  `updated_at` varchar(255) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `open_enquriychats` (
  `open_enquriychats_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `message` longtext NOT NULL,
  `enquiry_id` int(11) NOT NULL,
  `enquiry_user_id` int(11) NOT NULL,
  `reply_user_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `open_enquriys` (
  `open_enquriy_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` text NOT NULL,
  `description` longtext NOT NULL,
  `user_id` int(11) DEFAULT NULL,
  `ip_address` longtext CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `is_home` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime(6) NOT NULL,
  `updated_at` datetime(6) NOT NULL,
  `status` int(11) NOT NULL,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `is_email` int(11) NOT NULL DEFAULT 0,
  `name` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `company` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8 COLLATE=utf8_general_ci;

CREATE TABLE `pages` (
  `page_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `is_edit` int(11) NOT NULL,
  `meta_title` varchar(255) DEFAULT NULL,
  `meta_keyword` varchar(255) DEFAULT NULL,
  `meta_description` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `password_resets` (
  `email` varchar(255) NOT NULL,
  `token` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `uuid` char(36) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `personal_access_tokens` (
  `id` bigint(20) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `tokenable_type` varchar(255) NOT NULL,
  `tokenable_id` bigint(20) UNSIGNED NOT NULL,
  `name` varchar(255) NOT NULL,
  `token` varchar(64) NOT NULL,
  `abilities` text DEFAULT NULL,
  `last_used_at` timestamp NULL DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `plis` (
  `pli_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `status` int(11) NOT NULL,
  `user_id` int(11) NOT NULL DEFAULT 0,
  `type` int(11) DEFAULT NULL,
  `is_company` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `pli_other_companies` (
  `pli_other_company_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `company_logo` varchar(255) DEFAULT NULL,
  `company_name` varchar(255) DEFAULT NULL,
  `company_website` varchar(255) DEFAULT NULL,
  `cityname` varchar(255) DEFAULT NULL,
  `type` varchar(255) DEFAULT NULL,
  `is_available` varchar(255) DEFAULT NULL,
  `u_id` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `products` (
  `product_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `company_id` int(11) NOT NULL DEFAULT 0,
  `slug` varchar(255) NOT NULL,
  `title` varchar(255) NOT NULL,
  `code` varchar(255) DEFAULT NULL,
  `article_number` varchar(255) DEFAULT NULL,
  `content` varchar(255) DEFAULT NULL,
  `quantity` int(11) DEFAULT NULL,
  `category` int(11) NOT NULL DEFAULT 0,
  `sub_category` int(11) DEFAULT NULL,
  `short_description` text NOT NULL,
  `description` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `file_id` int(11) NOT NULL,
  `file_ids` text NOT NULL,
  `is_gold` int(11) DEFAULT NULL,
  `is_featured` int(11) DEFAULT NULL,
  `is_recommended` int(11) NOT NULL DEFAULT 0,
  `best_product` int(11) NOT NULL DEFAULT 0,
  `status` int(11) NOT NULL,
  `is_approve` int(11) NOT NULL DEFAULT 0,
  `application` varchar(255) DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `approved_at` datetime DEFAULT NULL,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `item_category_id` int(11) DEFAULT 0,
  `item_subcategory_id` int(11) DEFAULT 0,
  `item_id` int(11) DEFAULT 0,
  `keyword_id` int(11) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `product_keywords` (
  `product_keyword_id` int(11) NOT NULL,
  `item_subcategory_id` int(11) NOT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1 COMMENT '1 = Active, 0 = Inactive',
  `is_main` int(11) NOT NULL DEFAULT 0,
  `created_at` datetime NOT NULL DEFAULT current_timestamp(),
  `updated_at` datetime NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `registrations` (
  `registration_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `category` varchar(255) NOT NULL,
  `name` varchar(255) DEFAULT NULL,
  `designation` varchar(255) NOT NULL,
  `organization` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `mobile` varchar(255) DEFAULT NULL,
  `state` int(11) NOT NULL DEFAULT 0,
  `city` int(11) NOT NULL DEFAULT 0,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `registration_histories` (
  `registration_history_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` varchar(255) NOT NULL,
  `newsLatter_id` varchar(255) NOT NULL,
  `created_at` varchar(255) NOT NULL,
  `is_mail` int(11) NOT NULL DEFAULT 0,
  `code` varchar(255) DEFAULT NULL,
  `email_view_count` int(11) NOT NULL DEFAULT 0,
  `updated_at` varchar(255) NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `review_ratings` (
  `review_rating_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `product_id` int(11) DEFAULT NULL,
  `company_id` int(11) DEFAULT NULL,
  `rating` int(11) DEFAULT NULL,
  `review` text DEFAULT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `roles` (
  `role_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `ticket_category` int(11) NOT NULL DEFAULT 0,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `seller_categories` (
  `seller_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `category_id` int(11) NOT NULL,
  `subcategory_id` int(11) DEFAULT NULL,
  `created_at` datetime DEFAULT current_timestamp(),
  `updated_at` datetime DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `is_valid_subcategory` tinyint(1) DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `seller_mail_histories` (
  `seller_mail_history_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `mail_type` int(11) NOT NULL COMMENT '0=''direct'',1=''selected'',3=''all''',
  `mail_template_id` int(11) NOT NULL,
  `mail` varchar(255) NOT NULL,
  `email_id` int(11) NOT NULL,
  `user_id` int(11) NOT NULL,
  `is_sent` int(11) NOT NULL,
  `is_failed` int(11) NOT NULL,
  `company_id` varchar(255) NOT NULL,
  `mail_send_time` varchar(255) NOT NULL,
  `ip_address` text NOT NULL,
  `city` varchar(255) NOT NULL,
  `state` varchar(255) NOT NULL,
  `country` varchar(255) NOT NULL,
  `location` text NOT NULL,
  `created_at` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `reason` text DEFAULT NULL,
  `updated_at` varchar(255) NOT NULL DEFAULT '0',
  `is_open` tinyint(1) NOT NULL DEFAULT 0,
  `open_token` varchar(255) DEFAULT NULL,
  `open_count` int(11) NOT NULL DEFAULT 0,
  `opened_at` datetime DEFAULT NULL,
  `last_open_ip` varchar(45) DEFAULT NULL,
  `last_user_agent` text DEFAULT NULL,
  `mail_code` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `seller_messages` (
  `seller_message_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `message` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `seo_pages` (
  `seo_page_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `title` varchar(255) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `meta_title` text DEFAULT NULL,
  `meta_keywords` text NOT NULL,
  `meta_description` text DEFAULT NULL,
  `meta_image` text DEFAULT NULL,
  `created_at` datetime NOT NULL,
  `updated_at` datetime NOT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `shortcut_menus` (
  `shortcut_id` bigint(20) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `link` varchar(255) NOT NULL,
  `status` tinyint(1) NOT NULL DEFAULT 1 COMMENT '1 = Active, 0 = Inactive',
  `is_delete` tinyint(1) NOT NULL DEFAULT 0 COMMENT '0 = Active, 1 = Deleted',
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp() ON UPDATE current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `site_settings` (
  `site_setting_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `meta_key` varchar(255) NOT NULL,
  `meta_value` text NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `sponsored_companies` (
  `id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `file_id` int(11) DEFAULT 0,
  `url` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `states` (
  `state_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(30) NOT NULL,
  `country_id` int(11) NOT NULL DEFAULT 1
) ENGINE=InnoDB DEFAULT CHARSET=latin1 COLLATE=latin1_swedish_ci;

CREATE TABLE `sub_categories` (
  `sub_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `slug` varchar(255) DEFAULT NULL,
  `file_id` int(11) NOT NULL DEFAULT 0,
  `name` varchar(255) NOT NULL,
  `category` int(11) NOT NULL DEFAULT 0,
  `status` int(11) NOT NULL DEFAULT 0,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `testimonials` (
  `testimonial_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `description` text NOT NULL,
  `status` int(11) NOT NULL,
  `file_id` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `tickets` (
  `tickets_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `fname` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `lname` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `phone` varchar(255) DEFAULT NULL,
  `email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `cc_email` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `ticket_id` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `title` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `attachment` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `message` text CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `status` int(11) DEFAULT NULL COMMENT '0=pending, 1=inprogress, 2= resolved, 3=cancel',
  `otp` int(11) DEFAULT NULL,
  `is_complete` int(11) NOT NULL DEFAULT 0,
  `priority` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `category` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `created_by` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `token` varchar(255) CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `added_by` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `ticket_categories` (
  `ticket_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `email` varchar(255) NOT NULL,
  `status` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `ticket_replies` (
  `ticket_reply_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) DEFAULT NULL,
  `ticket_id` varchar(255) DEFAULT NULL,
  `reply` text DEFAULT NULL,
  `added_by` varchar(255) DEFAULT NULL,
  `attachment` text DEFAULT NULL,
  `media_type` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NULL DEFAULT current_timestamp()
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `upload_images` (
  `upload_image_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `file` text NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `ref_id` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `users` (
  `user_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `company_id` int(11) DEFAULT NULL,
  `elcina_member` int(11) NOT NULL DEFAULT 2 COMMENT '1="elcina member",2="not",3="not sure"',
  `fname` varchar(255) DEFAULT NULL,
  `lname` varchar(255) DEFAULT NULL,
  `email` varchar(255) DEFAULT NULL,
  `mobile` varchar(255) DEFAULT NULL,
  `alternate_number` text DEFAULT NULL,
  `step` int(11) NOT NULL DEFAULT 0,
  `mode` int(11) NOT NULL COMMENT '0=''online'',1=''offline''',
  `password` varchar(255) NOT NULL,
  `real_password` varchar(255) NOT NULL,
  `country` varchar(255) DEFAULT NULL,
  `state` varchar(255) DEFAULT NULL,
  `city` varchar(255) NOT NULL,
  `address` text NOT NULL,
  `zipcode` varchar(25) DEFAULT NULL,
  `remember_token` varchar(255) NOT NULL,
  `is_seller` int(11) NOT NULL,
  `membership_plan_id` int(11) NOT NULL DEFAULT 0,
  `plan_price` int(11) NOT NULL DEFAULT 0,
  `file_id` int(11) NOT NULL DEFAULT 0,
  `status` int(11) NOT NULL,
  `payment_status` int(11) NOT NULL COMMENT '0="Payment done",1="Payment Pending"',
  `is_approve` int(11) NOT NULL,
  `approve_date` timestamp NULL DEFAULT NULL,
  `email_token` varchar(255) DEFAULT NULL,
  `is_email_verify` int(11) NOT NULL,
  `is_complete` int(11) NOT NULL DEFAULT 0,
  `company_file_id` int(11) DEFAULT NULL,
  `featured_company` int(11) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL,
  `user_company` varchar(255) DEFAULT NULL,
  `is_intrest` int(11) NOT NULL,
  `step_decline` int(11) NOT NULL DEFAULT 0,
  `is_new` int(11) NOT NULL DEFAULT 0,
  `step_prograss` int(11) NOT NULL DEFAULT 0,
  `website` varchar(255) NOT NULL,
  `products` text NOT NULL,
  `request_admin` int(11) NOT NULL,
  `is_delete` int(11) NOT NULL DEFAULT 0,
  `is_mail_test` int(11) NOT NULL DEFAULT 0,
  `is_admin` int(11) NOT NULL DEFAULT 0,
  `aal_test_mail` int(11) NOT NULL DEFAULT 0,
  `otp` varchar(255) DEFAULT NULL,
  `is_otp` int(11) NOT NULL DEFAULT 0,
  `is_trading` int(11) NOT NULL DEFAULT 0,
  `walkin_buyer` int(11) NOT NULL DEFAULT 0,
  `is_walkin_new` int(11) NOT NULL DEFAULT 0,
  `member_role` int(11) NOT NULL DEFAULT 1,
  `is_profile` tinyint(1) DEFAULT 0,
  `is_company` tinyint(1) DEFAULT 0,
  `is_product` tinyint(1) DEFAULT 0,
  `country_code` varchar(255) DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE `user_activity` (
  `user_activity_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `type` varchar(255) DEFAULT NULL,
  `is_side` varchar(255) DEFAULT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `user_category` (
  `user_category_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `name` varchar(255) NOT NULL,
  `status` int(11) NOT NULL DEFAULT 1,
  `type` int(11) NOT NULL,
  `user_type` varchar(255) NOT NULL,
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `user_messages` (
  `user_message_id` int(11) NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `message_id` int(11) DEFAULT NULL,
  `user_id` int(11) NOT NULL,
  `company_id` int(11) NOT NULL,
  `seller_id` int(11) NOT NULL,
  `user_company_id` int(11) NOT NULL,
  `message` text NOT NULL,
  `read_message` int(11) NOT NULL,
  `created_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `updated_at` timestamp NOT NULL DEFAULT current_timestamp(),
  `is_delete` int(11) NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci;

CREATE TABLE `zoho_tokens` (
  `zoho_token_id` bigint(20) UNSIGNED NOT NULL,
  `uuid` char(36) DEFAULT NULL,
  `access_token` varchar(2048) NOT NULL,
  `refresh_token` varchar(2048) DEFAULT NULL,
  `expires_at` timestamp NOT NULL DEFAULT current_timestamp() ON UPDATE current_timestamp(),
  `created_at` timestamp NULL DEFAULT NULL,
  `updated_at` timestamp NULL DEFAULT NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE `activities`
  ADD PRIMARY KEY (`activity_id`);

ALTER TABLE `admins`
  ADD PRIMARY KEY (`admin_id`),
  ADD UNIQUE KEY `admins_email_unique` (`email`),
  ADD KEY `postcode` (`postcode`,`role`,`state`,`is_seller`,`status`,`ticket_category`),
  ADD KEY `admin_id` (`admin_id`);

ALTER TABLE `applications`
  ADD PRIMARY KEY (`application_id`),
  ADD KEY `application_id` (`application_id`,`cat_file_id`,`stock_file_id`,`status`,`top_category`,`is_delete`);

ALTER TABLE `buyerenquiry`
  ADD PRIMARY KEY (`buyerenquiry_id`),
  ADD KEY `buyerenquiry_id` (`buyerenquiry_id`,`user_id`,`reciever_id`);

ALTER TABLE `buyerinterests`
  ADD PRIMARY KEY (`buyerinterest_id`),
  ADD KEY `buyerinterest_id` (`buyerinterest_id`,`buyer_id`,`core_activity_id`,`activity_id`);

ALTER TABLE `buyer_sourcing_interests`
  ADD PRIMARY KEY (`buyer_sourcing_interest_id`),
  ADD KEY `buyer_sourcing_interest_id` (`buyer_sourcing_interest_id`,`user_id`,`item_category_id`,`item_subcategory_id`);

ALTER TABLE `categories`
  ADD PRIMARY KEY (`category_id`),
  ADD UNIQUE KEY `uq_categories_name` (`name`),
  ADD KEY `idx_categories_active` (`status`,`is_delete`),
  ADD KEY `category_id` (`category_id`,`cat_file_id`,`stock_file_id`,`status`,`top_category`,`is_delete`);

ALTER TABLE `category_conflict_logs`
  ADD PRIMARY KEY (`category_conflict_log_id`),
  ADD UNIQUE KEY `uuid` (`uuid`);

ALTER TABLE `cities`
  ADD PRIMARY KEY (`city_id`),
  ADD KEY `city_id` (`city_id`,`state_id`);

ALTER TABLE `colors`
  ADD PRIMARY KEY (`color_id`),
  ADD UNIQUE KEY `uuid` (`uuid`);

ALTER TABLE `company_info`
  ADD PRIMARY KEY (`company_id`),
  ADD KEY `company_id` (`company_id`,`user_type`,`callin_pin`,`type`,`company_logo`,`is_verified`,`is_star_seller`,`featured_company`,`sample_file_id`,`company_sample_ppt_file`,`company_video`,`is_delete`,`is_pli`),
  ADD KEY `idx_company_info_company_id` (`company_id`);

ALTER TABLE `contacts`
  ADD PRIMARY KEY (`contact_id`),
  ADD KEY `contact_id` (`contact_id`,`is_delete`);

ALTER TABLE `core_activities`
  ADD PRIMARY KEY (`core_activity_id`),
  ADD KEY `core_activity_id` (`core_activity_id`,`file_id`,`status`,`is_delete`);

ALTER TABLE `countries`
  ADD PRIMARY KEY (`country_id`),
  ADD KEY `country_id` (`country_id`,`phonecode`);

ALTER TABLE `demo_products`
  ADD PRIMARY KEY (`product_id`),
  ADD KEY `idx_category` (`category`),
  ADD KEY `idx_category_active` (`category`),
  ADD KEY `idx_sub_category` (`sub_category`),
  ADD KEY `idx_item_category` (`item_category_id`),
  ADD KEY `idx_item_subcategory` (`item_subcategory_id`),
  ADD KEY `idx_item` (`item_id`);

ALTER TABLE `designations`
  ADD PRIMARY KEY (`designation_id`),
  ADD KEY `designation_id` (`designation_id`,`status`);

ALTER TABLE `emails`
  ADD PRIMARY KEY (`email_id`),
  ADD UNIQUE KEY `title` (`title`),
  ADD KEY `email_id` (`email_id`,`is_seller_direct`,`status`);

ALTER TABLE `email_verifies`
  ADD PRIMARY KEY (`email_verify_id`),
  ADD KEY `email_verify_id` (`email_verify_id`);

ALTER TABLE `enquiries`
  ADD PRIMARY KEY (`enquiry_id`),
  ADD KEY `enquiry_id` (`enquiry_id`,`type`,`company_id`,`user_id`,`buyer_company_id`,`quantity`,`status`,`is_delete`,`is_approve`),
  ADD KEY `idx_enquiries_user_id` (`user_id`),
  ADD KEY `idx_enquiries_company_id` (`company_id`);

ALTER TABLE `enquiry_messages`
  ADD PRIMARY KEY (`enquiry_message_id`),
  ADD KEY `enquiry_message_id` (`enquiry_message_id`,`enquiry_id`,`buyer_company_id`,`seller_company_id`,`is_delete`);

ALTER TABLE `enquiry_track`
  ADD PRIMARY KEY (`enquiry_track_id`),
  ADD KEY `enquiry_track_id` (`enquiry_track_id`,`user_id`,`company_id`,`product_id`);

ALTER TABLE `enquiry_users`
  ADD PRIMARY KEY (`enquiry_user_id`),
  ADD KEY `enquiry_user_id` (`enquiry_user_id`,`company_id`,`product_id`,`enquiry_id`,`enquiry_status`,`shortlist`,`is_delete`);

ALTER TABLE `failed_jobs`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `failed_jobs_uuid_unique` (`uuid`);

ALTER TABLE `faqcategories`
  ADD PRIMARY KEY (`faqcategory_id`),
  ADD KEY `faqcategory_id` (`faqcategory_id`,`status`);

ALTER TABLE `faqs`
  ADD PRIMARY KEY (`faq_id`),
  ADD KEY `faq_id` (`faq_id`,`category`,`status`,`is_delete`);

ALTER TABLE `front_menu`
  ADD PRIMARY KEY (`front_menu_id`),
  ADD UNIQUE KEY `uuid` (`uuid`),
  ADD KEY `front_menu_id` (`front_menu_id`,`parent_id`,`is_show`,`status`,`type`,`position`);

ALTER TABLE `home_banners`
  ADD PRIMARY KEY (`home_banner_id`),
  ADD KEY `home_banner_id` (`home_banner_id`,`file_id`,`status`,`is_delete`);

ALTER TABLE `home_settings`
  ADD PRIMARY KEY (`home_setting_id`),
  ADD KEY `home_setting_id` (`home_setting_id`);

ALTER TABLE `interest_categories`
  ADD PRIMARY KEY (`interest_category_id`),
  ADD KEY `interest_category_id` (`interest_category_id`,`file_id`,`status`);

ALTER TABLE `interest_sub_categories`
  ADD PRIMARY KEY (`interest_sub_category_id`),
  ADD KEY `interest_sub_category_id` (`interest_sub_category_id`,`interest_category_id`,`status`);

ALTER TABLE `items`
  ADD PRIMARY KEY (`item_id`),
  ADD UNIQUE KEY `uq_items_name` (`name`),
  ADD KEY `file_id` (`file_id`),
  ADD KEY `idx_items` (`category_id`,`subcategory_id`,`status`),
  ADD KEY `item_id` (`item_id`,`item_category_id`,`item_sub_category_id`);

ALTER TABLE `item_category`
  ADD PRIMARY KEY (`item_category_id`),
  ADD UNIQUE KEY `uq_item_category_name` (`name`),
  ADD KEY `file_id` (`file_id`),
  ADD KEY `idx_item_category` (`category_id`,`subcategory_id`,`status`),
  ADD KEY `item_category_id` (`item_category_id`);

ALTER TABLE `item_subcategory`
  ADD PRIMARY KEY (`item_subcategory_id`),
  ADD UNIQUE KEY `uq_item_subcategory_name` (`name`),
  ADD KEY `file_id` (`file_id`),
  ADD KEY `idx_item_subcategory` (`item_category_id`,`category_id`,`status`);

ALTER TABLE `knowledge_centers`
  ADD PRIMARY KEY (`knowledge_center_id`),
  ADD KEY `knowledge_center_id` (`knowledge_center_id`,`file_id`,`status`,`is_delete`);

ALTER TABLE `mail_master`
  ADD PRIMARY KEY (`mail_master_id`);

ALTER TABLE `membership_details`
  ADD PRIMARY KEY (`membership_detail_id`),
  ADD KEY `membership_detail_id` (`membership_detail_id`,`company_id`,`plan_id`,`user`,`used_user`,`remaining_user`,`category`,`used_category`,`remaining_category`,`product`,`used_product`,`remaining_product`,`core_activity`,`used_core_activity`,`remaining_core_activity`);

ALTER TABLE `membership_plans`
  ADD PRIMARY KEY (`membership_plan_id`),
  ADD KEY `membership_plan_id` (`membership_plan_id`,`status`,`price`,`free`,`user`,`enquiries`,`category`,`product`,`is_default`,`expire_days`,`is_delete`);

ALTER TABLE `member_roles`
  ADD PRIMARY KEY (`member_role_id`),
  ADD KEY `member_role_id` (`member_role_id`,`status`);

ALTER TABLE `migrations`
  ADD PRIMARY KEY (`id`);

ALTER TABLE `nature_businesses`
  ADD PRIMARY KEY (`nature_business_id`),
  ADD UNIQUE KEY `uuid` (`uuid`),
  ADD KEY `nature_business_id` (`nature_business_id`,`status`);

ALTER TABLE `news_latters`
  ADD PRIMARY KEY (`newsletter_id`),
  ADD KEY `newsletter_id` (`newsletter_id`,`user_type`,`history_type`,`is_delete`);

ALTER TABLE `news_latter_histories`
  ADD PRIMARY KEY (`news_latter_history_id`),
  ADD KEY `news_latter_history_id` (`news_latter_history_id`,`is_mail`,`email_view_count`);

ALTER TABLE `open_enquiryemails`
  ADD PRIMARY KEY (`open_enquiryemail_id`),
  ADD KEY `open_enquiryemail_id` (`open_enquiryemail_id`,`user_id`,`status`);

ALTER TABLE `open_enquriychats`
  ADD PRIMARY KEY (`open_enquriychats_id`),
  ADD KEY `open_enquriychats` (`user_id`);

ALTER TABLE `open_enquriys`
  ADD PRIMARY KEY (`open_enquriy_id`),
  ADD KEY `open_enquriys` (`user_id`),
  ADD KEY `open_enquriy_id` (`open_enquriy_id`,`user_id`,`is_home`,`status`,`is_delete`,`is_email`);

ALTER TABLE `pages`
  ADD PRIMARY KEY (`page_id`),
  ADD KEY `page_id` (`page_id`,`is_edit`,`is_delete`);

ALTER TABLE `password_resets`
  ADD KEY `password_resets_email_index` (`email`);

ALTER TABLE `personal_access_tokens`
  ADD PRIMARY KEY (`id`),
  ADD UNIQUE KEY `personal_access_tokens_token_unique` (`token`),
  ADD KEY `personal_access_tokens_tokenable_type_tokenable_id_index` (`tokenable_type`,`tokenable_id`);

ALTER TABLE `plis`
  ADD PRIMARY KEY (`pli_id`),
  ADD KEY `pli_id` (`pli_id`,`status`,`user_id`,`type`);

ALTER TABLE `pli_other_companies`
  ADD PRIMARY KEY (`pli_other_company_id`),
  ADD KEY `pli_other_company_id` (`pli_other_company_id`,`u_id`);

ALTER TABLE `products`
  ADD PRIMARY KEY (`product_id`),
  ADD KEY `product_id` (`product_id`,`user_id`,`company_id`,`quantity`,`category`,`sub_category`,`file_id`,`is_gold`,`is_featured`,`is_recommended`,`best_product`,`status`,`is_approve`,`is_delete`,`item_category_id`,`item_subcategory_id`,`item_id`),
  ADD KEY `fk_products_company` (`company_id`),
  ADD KEY `fk_products_user` (`user_id`),
  ADD KEY `idx_products_category` (`category`),
  ADD KEY `idx_products_sub_category` (`sub_category`),
  ADD KEY `idx_products_item_category` (`item_category_id`),
  ADD KEY `idx_products_item_subcategory` (`item_subcategory_id`),
  ADD KEY `idx_products_item` (`item_id`);

ALTER TABLE `product_keywords`
  ADD PRIMARY KEY (`product_keyword_id`);

ALTER TABLE `registrations`
  ADD PRIMARY KEY (`registration_id`),
  ADD KEY `registration_id` (`registration_id`,`state`,`city`,`is_delete`);

ALTER TABLE `registration_histories`
  ADD PRIMARY KEY (`registration_history_id`),
  ADD KEY `registration_history_id` (`registration_history_id`,`is_mail`,`email_view_count`);

ALTER TABLE `review_ratings`
  ADD PRIMARY KEY (`review_rating_id`),
  ADD KEY `review_ratings` (`user_id`),
  ADD KEY `review_rating_id` (`review_rating_id`,`user_id`,`product_id`,`company_id`,`rating`);

ALTER TABLE `roles`
  ADD PRIMARY KEY (`role_id`),
  ADD KEY `role_id` (`role_id`,`status`,`ticket_category`,`is_delete`);

ALTER TABLE `seller_categories`
  ADD PRIMARY KEY (`seller_category_id`),
  ADD KEY `idx_seller_categories` (`user_id`,`category_id`,`subcategory_id`),
  ADD KEY `seller_category_id` (`seller_category_id`,`is_valid_subcategory`);

ALTER TABLE `seller_mail_histories`
  ADD PRIMARY KEY (`seller_mail_history_id`),
  ADD KEY `seller_mail_histories` (`user_id`),
  ADD KEY `seller_mail_history_id` (`seller_mail_history_id`,`mail_type`,`mail_template_id`,`email_id`,`user_id`,`is_sent`,`is_failed`,`status`,`is_delete`);

ALTER TABLE `seller_messages`
  ADD PRIMARY KEY (`seller_message_id`),
  ADD KEY `seller_messages` (`user_id`),
  ADD KEY `seller_message_id` (`seller_message_id`);

ALTER TABLE `seo_pages`
  ADD PRIMARY KEY (`seo_page_id`),
  ADD KEY `idx_seo_pages` (`slug`),
  ADD KEY `seo_page_id` (`seo_page_id`);

ALTER TABLE `shortcut_menus`
  ADD PRIMARY KEY (`shortcut_id`),
  ADD KEY `shortcut_id` (`shortcut_id`,`status`,`is_delete`);

ALTER TABLE `site_settings`
  ADD PRIMARY KEY (`site_setting_id`),
  ADD KEY `site_setting_id` (`site_setting_id`);

ALTER TABLE `sponsored_companies`
  ADD PRIMARY KEY (`id`),
  ADD KEY `id` (`id`,`file_id`,`status`,`is_delete`);

ALTER TABLE `states`
  ADD PRIMARY KEY (`state_id`),
  ADD KEY `state_id` (`state_id`,`country_id`);

ALTER TABLE `sub_categories`
  ADD PRIMARY KEY (`sub_category_id`),
  ADD UNIQUE KEY `uq_sub_categories_name` (`name`),
  ADD KEY `idx_sub_categories` (`category`,`status`,`is_delete`);

ALTER TABLE `testimonials`
  ADD PRIMARY KEY (`testimonial_id`),
  ADD KEY `testimonial_id` (`testimonial_id`,`status`,`file_id`,`is_delete`);

ALTER TABLE `tickets`
  ADD PRIMARY KEY (`tickets_id`),
  ADD KEY `tickets_id` (`tickets_id`,`user_id`,`status`,`otp`,`is_complete`);

ALTER TABLE `ticket_categories`
  ADD PRIMARY KEY (`ticket_category_id`),
  ADD KEY `ticket_category_id` (`ticket_category_id`,`status`);

ALTER TABLE `ticket_replies`
  ADD PRIMARY KEY (`ticket_reply_id`),
  ADD KEY `ticket_reply_id` (`ticket_reply_id`,`user_id`);

ALTER TABLE `upload_images`
  ADD PRIMARY KEY (`upload_image_id`),
  ADD KEY `upload_image_id` (`upload_image_id`);

ALTER TABLE `users`
  ADD PRIMARY KEY (`user_id`),
  ADD UNIQUE KEY `users_email_unique` (`email`),
  ADD KEY `status` (`status`),
  ADD KEY `user_id` (`user_id`,`company_id`,`elcina_member`,`email`),
  ADD KEY `is_seller` (`is_seller`,`plan_price`,`file_id`,`status`,`payment_status`,`is_approve`,`is_email_verify`,`is_complete`,`company_file_id`,`is_intrest`,`step_decline`,`is_new`,`is_delete`,`is_mail_test`,`is_admin`,`is_otp`,`is_trading`,`walkin_buyer`,`is_walkin_new`,`is_profile`,`is_company`,`is_product`),
  ADD KEY `membership_plan_id` (`membership_plan_id`),
  ADD KEY `step` (`step`,`mode`),
  ADD KEY `idx_users_company_id` (`company_id`),
  ADD KEY `idx_users_user_id` (`user_id`);

ALTER TABLE `user_activity`
  ADD PRIMARY KEY (`user_activity_id`),
  ADD KEY `user_activity_id` (`user_activity_id`,`user_id`);

ALTER TABLE `user_category`
  ADD PRIMARY KEY (`user_category_id`),
  ADD KEY `user_category_id` (`user_category_id`,`status`,`type`);

ALTER TABLE `user_messages`
  ADD PRIMARY KEY (`user_message_id`),
  ADD KEY `user_messages_company` (`company_id`),
  ADD KEY `user_message_id` (`user_message_id`,`message_id`,`user_id`,`seller_id`,`user_company_id`,`read_message`,`is_delete`);

ALTER TABLE `zoho_tokens`
  ADD PRIMARY KEY (`zoho_token_id`);

ALTER TABLE `activities`
  MODIFY `activity_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `admins`
  MODIFY `admin_id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `applications`
  MODIFY `application_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `buyerenquiry`
  MODIFY `buyerenquiry_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `buyerinterests`
  MODIFY `buyerinterest_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `buyer_sourcing_interests`
  MODIFY `buyer_sourcing_interest_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `categories`
  MODIFY `category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `category_conflict_logs`
  MODIFY `category_conflict_log_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `cities`
  MODIFY `city_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `colors`
  MODIFY `color_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `company_info`
  MODIFY `company_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `contacts`
  MODIFY `contact_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `core_activities`
  MODIFY `core_activity_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `countries`
  MODIFY `country_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `demo_products`
  MODIFY `product_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `designations`
  MODIFY `designation_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `emails`
  MODIFY `email_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `email_verifies`
  MODIFY `email_verify_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `enquiries`
  MODIFY `enquiry_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `enquiry_messages`
  MODIFY `enquiry_message_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `enquiry_track`
  MODIFY `enquiry_track_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `enquiry_users`
  MODIFY `enquiry_user_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `failed_jobs`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `faqcategories`
  MODIFY `faqcategory_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `faqs`
  MODIFY `faq_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `front_menu`
  MODIFY `front_menu_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `home_banners`
  MODIFY `home_banner_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `home_settings`
  MODIFY `home_setting_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `interest_categories`
  MODIFY `interest_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `interest_sub_categories`
  MODIFY `interest_sub_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `items`
  MODIFY `item_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `item_category`
  MODIFY `item_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `item_subcategory`
  MODIFY `item_subcategory_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `knowledge_centers`
  MODIFY `knowledge_center_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `mail_master`
  MODIFY `mail_master_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `membership_details`
  MODIFY `membership_detail_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `membership_plans`
  MODIFY `membership_plan_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `member_roles`
  MODIFY `member_role_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `migrations`
  MODIFY `id` int(10) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `nature_businesses`
  MODIFY `nature_business_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `news_latters`
  MODIFY `newsletter_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `news_latter_histories`
  MODIFY `news_latter_history_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `open_enquiryemails`
  MODIFY `open_enquiryemail_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `open_enquriychats`
  MODIFY `open_enquriychats_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `open_enquriys`
  MODIFY `open_enquriy_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `pages`
  MODIFY `page_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `personal_access_tokens`
  MODIFY `id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `plis`
  MODIFY `pli_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `pli_other_companies`
  MODIFY `pli_other_company_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `products`
  MODIFY `product_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `product_keywords`
  MODIFY `product_keyword_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `registrations`
  MODIFY `registration_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `registration_histories`
  MODIFY `registration_history_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `review_ratings`
  MODIFY `review_rating_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `roles`
  MODIFY `role_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `seller_categories`
  MODIFY `seller_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `seller_mail_histories`
  MODIFY `seller_mail_history_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `seller_messages`
  MODIFY `seller_message_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `seo_pages`
  MODIFY `seo_page_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `shortcut_menus`
  MODIFY `shortcut_id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `site_settings`
  MODIFY `site_setting_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `sponsored_companies`
  MODIFY `id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `states`
  MODIFY `state_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `sub_categories`
  MODIFY `sub_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `testimonials`
  MODIFY `testimonial_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `tickets`
  MODIFY `tickets_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `ticket_categories`
  MODIFY `ticket_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `ticket_replies`
  MODIFY `ticket_reply_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `upload_images`
  MODIFY `upload_image_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `users`
  MODIFY `user_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_activity`
  MODIFY `user_activity_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_category`
  MODIFY `user_category_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `user_messages`
  MODIFY `user_message_id` int(11) NOT NULL AUTO_INCREMENT;

ALTER TABLE `zoho_tokens`
  MODIFY `zoho_token_id` bigint(20) UNSIGNED NOT NULL AUTO_INCREMENT;

ALTER TABLE `enquiries`
  ADD CONSTRAINT `fk_enquiries_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `open_enquriychats`
  ADD CONSTRAINT `open_enquriychats` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `open_enquriys`
  ADD CONSTRAINT `open_enquriys` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `products`
  ADD CONSTRAINT `fk_products_company` FOREIGN KEY (`company_id`) REFERENCES `company_info` (`company_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  ADD CONSTRAINT `fk_products_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `review_ratings`
  ADD CONSTRAINT `review_ratings` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `seller_mail_histories`
  ADD CONSTRAINT `seller_mail_histories` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;

ALTER TABLE `seller_messages`
  ADD CONSTRAINT `seller_messages` FOREIGN KEY (`user_id`) REFERENCES `users` (`user_id`) ON DELETE CASCADE ON UPDATE CASCADE;