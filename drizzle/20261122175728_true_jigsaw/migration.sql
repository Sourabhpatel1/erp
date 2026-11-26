CREATE TABLE `organization_addresses` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`title` text NOT NULL,
	`address` text NOT NULL,
	`state` text NOT NULL,
	`district` text NOT NULL,
	`city` text NOT NULL,
	`postal_code` text NOT NULL,
	`email_address` text,
	`contact_number` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_organization_addresses_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `organization_contacts` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`salutation` text NOT NULL,
	`name` text NOT NULL,
	`designation` text NOT NULL,
	`email_address` text NOT NULL,
	`contact_number` text NOT NULL,
	`comments` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_organization_contacts_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `organizations` (
	`id` text PRIMARY KEY,
	`name` text NOT NULL UNIQUE,
	`type` text NOT NULL,
	`registration_id` text,
	`email_address` text,
	`contact_number` text,
	`website_url` text,
	`fy_start_date` integer,
	`fy_start_month` integer,
	`fy_end_date` integer,
	`fy_end_month` integer,
	`gst_registration` integer DEFAULT false NOT NULL,
	`gstin` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT "chk_org_gstin_consistency" CHECK(("gst_registration" = 1 AND "gstin" IS NOT NULL) OR ("gst_registration" = 0 AND "gstin" IS NULL)),
	CONSTRAINT "chk_org_fy_months" CHECK(("fy_start_month" IS NULL OR ("fy_start_month" BETWEEN 1 AND 12)) AND ("fy_end_month" IS NULL OR ("fy_end_month" BETWEEN 1 AND 12)))
);
--> statement-breakpoint
CREATE TABLE `organization_members` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`base_role` text DEFAULT 'VIEWER' NOT NULL,
	`is_org_admin` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`joined_at` integer NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_organization_members_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_organization_members_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_org_member` UNIQUE(`organization_id`,`user_id`)
);
--> statement-breakpoint
CREATE TABLE `role_permissions` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`role_id` text NOT NULL,
	`module` text NOT NULL,
	`table_name` text,
	`action` text NOT NULL,
	`effect` text DEFAULT 'ALLOW' NOT NULL,
	`allowed_columns_json` text,
	`row_filter_expr` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_role_permissions_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_role_permissions_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_role_perm_scope` UNIQUE(`role_id`,`module`,`table_name`,`action`)
);
--> statement-breakpoint
CREATE TABLE `roles` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`description` text,
	`is_system_role` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_roles_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_role_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_role_code_per_org` UNIQUE(`organization_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` text PRIMARY KEY,
	`user_id` text NOT NULL,
	`active_organization_id` text,
	`token_hash` text NOT NULL UNIQUE,
	`ip_address` text,
	`user_agent` text,
	`expires_at` integer NOT NULL,
	`revoked_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_sessions_active_organization_id_organizations_id_fk` FOREIGN KEY (`active_organization_id`) REFERENCES `organizations`(`id`) ON DELETE SET NULL
);
--> statement-breakpoint
CREATE TABLE `user_permission_overrides` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`module` text NOT NULL,
	`table_name` text,
	`action` text NOT NULL,
	`effect` text NOT NULL,
	`allowed_columns_json` text,
	`row_filter_expr` text,
	`reason` text,
	`configured_by_user_id` text,
	`expires_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_user_permission_overrides_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_permission_overrides_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_permission_overrides_configured_by_user_id_users_id_fk` FOREIGN KEY (`configured_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
	CONSTRAINT `uq_user_perm_override_scope` UNIQUE(`organization_id`,`user_id`,`module`,`table_name`,`action`),
	CONSTRAINT "chk_user_perm_override_expiry" CHECK("expires_at" IS NULL OR "expires_at" > "created_at")
);
--> statement-breakpoint
CREATE TABLE `user_role_assignments` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`user_id` text NOT NULL,
	`role_id` text NOT NULL,
	`assigned_by_user_id` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_user_role_assignments_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_role_assignments_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_role_assignments_role_id_roles_id_fk` FOREIGN KEY (`role_id`) REFERENCES `roles`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_user_role_assignments_assigned_by_user_id_users_id_fk` FOREIGN KEY (`assigned_by_user_id`) REFERENCES `users`(`id`) ON DELETE SET NULL,
	CONSTRAINT `uq_user_role_per_org` UNIQUE(`organization_id`,`user_id`,`role_id`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` text PRIMARY KEY,
	`email` text NOT NULL UNIQUE,
	`username` text UNIQUE,
	`full_name` text NOT NULL,
	`phone_number` text,
	`password_hash` text NOT NULL,
	`is_system_admin` integer DEFAULT false NOT NULL,
	`status` text DEFAULT 'INVITED' NOT NULL,
	`last_login_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE `accounts` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`parent_id` text,
	`name` text NOT NULL,
	`code` text,
	`type` text NOT NULL,
	`sub_type` text NOT NULL,
	`cash_flow_type` text NOT NULL,
	`normal_balance` text,
	`is_group` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_accounts_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_accounts_parent_id_accounts_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_account_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_account_code_per_org` UNIQUE(`organization_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `journal_entries` (
	`id` text PRIMARY KEY,
	`journal_id` text NOT NULL,
	`account_id` text NOT NULL,
	`entry_type` text NOT NULL,
	`amount` integer NOT NULL,
	`remarks` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_journal_entries_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_journal_entries_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT "chk_journal_entries_amount_positive" CHECK("amount" > 0)
);
--> statement-breakpoint
CREATE TABLE `journals` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`reverses_journal_id` text,
	`type` text NOT NULL,
	`number` text NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`date` integer NOT NULL,
	`narration` text NOT NULL,
	`reference_doc` text,
	`reference_doc_id` text,
	`posted_at` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_journals_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_journals_reverses_journal_id_journals_id_fk` FOREIGN KEY (`reverses_journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_journal_number_per_org` UNIQUE(`organization_id`,`number`),
	CONSTRAINT "chk_journals_posted_timestamp" CHECK("status" != 'POSTED' OR "posted_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `tax_components` (
	`id` text PRIMARY KEY,
	`tax_id` text NOT NULL,
	`account_id` text,
	`component_type` text NOT NULL,
	`name` text NOT NULL,
	`rate_bps` integer DEFAULT 0 NOT NULL,
	`sort_order` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_tax_components_tax_id_taxes_id_fk` FOREIGN KEY (`tax_id`) REFERENCES `taxes`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_tax_components_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT "chk_tax_components_rate_order" CHECK("rate_bps" >= 0 AND "rate_bps" <= 10000 AND "sort_order" > 0)
);
--> statement-breakpoint
CREATE TABLE `taxes` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`rate_bps` integer DEFAULT 0 NOT NULL,
	`is_compound` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_taxes_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_tax_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_tax_code_per_org` UNIQUE(`organization_id`,`code`),
	CONSTRAINT "chk_taxes_rate_bps" CHECK("rate_bps" >= 0 AND "rate_bps" <= 10000)
);
--> statement-breakpoint
CREATE TABLE `product_stock` (
	`id` text PRIMARY KEY,
	`product_id` text NOT NULL,
	`warehouse_id` text NOT NULL,
	`received_quantity` integer NOT NULL,
	`remaining_quantity` integer NOT NULL,
	`unit_price` integer NOT NULL,
	`batch_no` text,
	`manufacturing_date` integer,
	`expiry_date` integer,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_product_stock_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_product_stock_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT "chk_product_stock_qty_price" CHECK("received_quantity" >= 0 AND "remaining_quantity" >= 0 AND "remaining_quantity" <= "received_quantity" AND "unit_price" >= 0)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`inventory_account_id` text NOT NULL,
	`cost_account_id` text NOT NULL,
	`unit_id` text NOT NULL,
	`parent_id` text,
	`purchase_tax_id` text,
	`sales_tax_id` text,
	`name` text NOT NULL,
	`type` text DEFAULT 'TRADE_GOODS' NOT NULL,
	`valuation_method` text DEFAULT 'FIFO' NOT NULL,
	`hsn_code` text,
	`sku` text,
	`reorder_level` integer DEFAULT 0 NOT NULL,
	`description` text,
	`is_category` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_products_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_products_inventory_account_id_accounts_id_fk` FOREIGN KEY (`inventory_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_products_cost_account_id_accounts_id_fk` FOREIGN KEY (`cost_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_products_unit_id_units_id_fk` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`),
	CONSTRAINT `fk_products_parent_id_products_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `products`(`id`),
	CONSTRAINT `fk_products_purchase_tax_id_taxes_id_fk` FOREIGN KEY (`purchase_tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT `fk_products_sales_tax_id_taxes_id_fk` FOREIGN KEY (`sales_tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT `uq_product_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_product_sku_per_org` UNIQUE(`organization_id`,`sku`),
	CONSTRAINT "chk_products_reorder_level" CHECK("reorder_level" >= 0)
);
--> statement-breakpoint
CREATE TABLE `services` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`cost_account_id` text NOT NULL,
	`unit_id` text NOT NULL,
	`parent_id` text,
	`purchase_tax_id` text,
	`sales_tax_id` text,
	`name` text NOT NULL,
	`code` text,
	`sac_code` text,
	`description` text,
	`is_category` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_services_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_services_cost_account_id_accounts_id_fk` FOREIGN KEY (`cost_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_services_unit_id_units_id_fk` FOREIGN KEY (`unit_id`) REFERENCES `units`(`id`),
	CONSTRAINT `fk_services_parent_id_services_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `services`(`id`),
	CONSTRAINT `fk_services_purchase_tax_id_taxes_id_fk` FOREIGN KEY (`purchase_tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT `fk_services_sales_tax_id_taxes_id_fk` FOREIGN KEY (`sales_tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT `uq_service_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_service_code_per_org` UNIQUE(`organization_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `stock_movements` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`warehouse_id` text NOT NULL,
	`product_id` text NOT NULL,
	`product_stock_id` text,
	`journal_id` text,
	`account_id` text,
	`transfer_id` text,
	`movement_date` integer NOT NULL,
	`direction` text NOT NULL,
	`type` text NOT NULL,
	`quantity` integer NOT NULL,
	`unit_price` integer DEFAULT 0 NOT NULL,
	`total_value` integer DEFAULT 0 NOT NULL,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_stock_movements_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_stock_movements_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_stock_movements_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`),
	CONSTRAINT `fk_stock_movements_product_stock_id_product_stock_id_fk` FOREIGN KEY (`product_stock_id`) REFERENCES `product_stock`(`id`),
	CONSTRAINT `fk_stock_movements_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `fk_stock_movements_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT "chk_stock_movements_positive_values" CHECK("quantity" > 0 AND "unit_price" >= 0 AND "total_value" >= 0)
);
--> statement-breakpoint
CREATE TABLE `units` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`abbr` text NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_units_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_unit_name_abbr_per_org` UNIQUE(`organization_id`,`name`,`abbr`)
);
--> statement-breakpoint
CREATE TABLE `warehouses` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`location` text,
	`state` text,
	`district` text,
	`postal_code` text NOT NULL,
	`email_address` text,
	`contact_number` text,
	`is_active` integer DEFAULT true NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_warehouses_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_warehouse_name_per_org` UNIQUE(`organization_id`,`name`)
);
--> statement-breakpoint
CREATE TABLE `customer_addresses` (
	`id` text PRIMARY KEY,
	`customer_id` text NOT NULL,
	`title` text NOT NULL,
	`address` text NOT NULL,
	`state` text NOT NULL,
	`district` text NOT NULL,
	`city` text NOT NULL,
	`postal_code` text NOT NULL,
	`email_address` text,
	`contact_number` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_customer_addresses_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `customer_contacts` (
	`id` text PRIMARY KEY,
	`customer_id` text NOT NULL,
	`salutation` text NOT NULL,
	`name` text NOT NULL,
	`designation` text NOT NULL,
	`email_address` text NOT NULL,
	`contact_number` text NOT NULL,
	`comments` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_customer_contacts_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`account_id` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`gst_registration` integer DEFAULT false NOT NULL,
	`gstin` text,
	`code` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_customers_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_customers_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_customer_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_customer_gst_per_org` UNIQUE(`organization_id`,`gstin`),
	CONSTRAINT `uq_customer_code_per_org` UNIQUE(`organization_id`,`code`),
	CONSTRAINT "chk_customer_gstin_consistency" CHECK(("gst_registration" = 1 AND "gstin" IS NOT NULL) OR ("gst_registration" = 0 AND "gstin" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `vendor_addresses` (
	`id` text PRIMARY KEY,
	`vendor_id` text NOT NULL,
	`title` text NOT NULL,
	`address` text NOT NULL,
	`state` text NOT NULL,
	`district` text NOT NULL,
	`city` text NOT NULL,
	`postal_code` text NOT NULL,
	`email_address` text,
	`contact_number` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_vendor_addresses_vendor_id_vendors_id_fk` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `vendor_contacts` (
	`id` text PRIMARY KEY,
	`vendor_id` text NOT NULL,
	`salutation` text NOT NULL,
	`name` text NOT NULL,
	`designation` text NOT NULL,
	`email_address` text NOT NULL,
	`contact_number` text NOT NULL,
	`comments` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_vendor_contacts_vendor_id_vendors_id_fk` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`) ON DELETE CASCADE
);
--> statement-breakpoint
CREATE TABLE `vendors` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`account_id` text NOT NULL,
	`name` text NOT NULL,
	`type` text NOT NULL,
	`gst_registration` integer DEFAULT false NOT NULL,
	`gstin` text,
	`code` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_vendors_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_vendors_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_vendor_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_vendor_gst_per_org` UNIQUE(`organization_id`,`gstin`),
	CONSTRAINT `uq_vendor_code_per_org` UNIQUE(`organization_id`,`code`),
	CONSTRAINT "chk_vendor_gstin_consistency" CHECK(("gst_registration" = 1 AND "gstin" IS NOT NULL) OR ("gst_registration" = 0 AND "gstin" IS NULL))
);
--> statement-breakpoint
CREATE TABLE `purchase_doc_line_items` (
	`id` text PRIMARY KEY,
	`purchase_doc_id` text NOT NULL,
	`line_number` integer DEFAULT 1 NOT NULL,
	`product_id` text,
	`service_id` text,
	`warehouse_id` text,
	`product_stock_id` text,
	`account_id` text,
	`tax_id` text,
	`hsn_or_sac_code` text,
	`tax_rate` integer DEFAULT 0 NOT NULL,
	`price` integer NOT NULL,
	`quantity` integer NOT NULL,
	`discount_percent` integer DEFAULT 0 NOT NULL,
	`discount_amount` integer DEFAULT 0 NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_purchase_doc_line_items_purchase_doc_id_purchase_document_id_fk` FOREIGN KEY (`purchase_doc_id`) REFERENCES `purchase_document`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_purchase_doc_line_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`),
	CONSTRAINT `fk_purchase_doc_line_items_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`),
	CONSTRAINT `fk_purchase_doc_line_items_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_purchase_doc_line_items_product_stock_id_product_stock_id_fk` FOREIGN KEY (`product_stock_id`) REFERENCES `product_stock`(`id`),
	CONSTRAINT `fk_purchase_doc_line_items_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_purchase_doc_line_items_tax_id_taxes_id_fk` FOREIGN KEY (`tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT "chk_purchase_line_item_has_item" CHECK(("product_id" IS NOT NULL AND "service_id" IS NULL) OR ("product_id" IS NULL AND "service_id" IS NOT NULL)),
	CONSTRAINT "chk_purchase_line_item_non_negative" CHECK("line_number" > 0 AND "quantity" > 0 AND "price" >= 0 AND "discount_percent" >= 0 AND "discount_percent" <= 10000 AND "discount_amount" >= 0 AND "tax_rate" >= 0)
);
--> statement-breakpoint
CREATE TABLE `purchase_document` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`vendor_id` text NOT NULL,
	`vendor_billing_address_id` text NOT NULL,
	`vendor_shipping_address_id` text NOT NULL,
	`billing_address_id` text NOT NULL,
	`shipping_address_id` text NOT NULL,
	`warehouse_id` text,
	`terms_id` text,
	`journal_id` text,
	`parent_doc_id` text,
	`type` text NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`date` integer NOT NULL,
	`delivery_date` integer,
	`due_date` integer,
	`number` text NOT NULL,
	`is_reverse_charge` integer DEFAULT false NOT NULL,
	`is_itc_eligible` integer DEFAULT true NOT NULL,
	`reference_doc` text,
	`reference_num` text,
	`remarks` text,
	`posted_at` integer,
	`posted_by` text,
	`voided_at` integer,
	`void_reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_purchase_document_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_purchase_document_vendor_id_vendors_id_fk` FOREIGN KEY (`vendor_id`) REFERENCES `vendors`(`id`),
	CONSTRAINT `fk_purchase_document_vendor_billing_address_id_vendor_addresses_id_fk` FOREIGN KEY (`vendor_billing_address_id`) REFERENCES `vendor_addresses`(`id`),
	CONSTRAINT `fk_purchase_document_vendor_shipping_address_id_vendor_addresses_id_fk` FOREIGN KEY (`vendor_shipping_address_id`) REFERENCES `vendor_addresses`(`id`),
	CONSTRAINT `fk_purchase_document_billing_address_id_organization_addresses_id_fk` FOREIGN KEY (`billing_address_id`) REFERENCES `organization_addresses`(`id`),
	CONSTRAINT `fk_purchase_document_shipping_address_id_organization_addresses_id_fk` FOREIGN KEY (`shipping_address_id`) REFERENCES `organization_addresses`(`id`),
	CONSTRAINT `fk_purchase_document_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_purchase_document_terms_id_purchase_terms_id_fk` FOREIGN KEY (`terms_id`) REFERENCES `purchase_terms`(`id`),
	CONSTRAINT `fk_purchase_document_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_purchase_doc_number_per_org_type` UNIQUE(`organization_id`,`type`,`number`),
	CONSTRAINT "chk_purchase_docs_posted_timestamp" CHECK("status" != 'POSTED' OR "posted_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `purchase_terms` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`for_doc_type` text,
	`title` text NOT NULL,
	`terms` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_purchase_terms_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_purchase_terms_title_per_org` UNIQUE(`organization_id`,`title`)
);
--> statement-breakpoint
CREATE TABLE `sales_doc_line_items` (
	`id` text PRIMARY KEY,
	`sales_doc_id` text NOT NULL,
	`line_number` integer DEFAULT 1 NOT NULL,
	`product_id` text,
	`service_id` text,
	`warehouse_id` text,
	`product_stock_id` text,
	`account_id` text,
	`tax_id` text,
	`hsn_or_sac_code` text,
	`tax_rate` integer DEFAULT 0 NOT NULL,
	`price` integer NOT NULL,
	`quantity` integer NOT NULL,
	`discount_percent` integer DEFAULT 0 NOT NULL,
	`discount_amount` integer DEFAULT 0 NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_sales_doc_line_items_sales_doc_id_sales_document_id_fk` FOREIGN KEY (`sales_doc_id`) REFERENCES `sales_document`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_sales_doc_line_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`),
	CONSTRAINT `fk_sales_doc_line_items_service_id_services_id_fk` FOREIGN KEY (`service_id`) REFERENCES `services`(`id`),
	CONSTRAINT `fk_sales_doc_line_items_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_sales_doc_line_items_product_stock_id_product_stock_id_fk` FOREIGN KEY (`product_stock_id`) REFERENCES `product_stock`(`id`),
	CONSTRAINT `fk_sales_doc_line_items_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_sales_doc_line_items_tax_id_taxes_id_fk` FOREIGN KEY (`tax_id`) REFERENCES `taxes`(`id`),
	CONSTRAINT "chk_sales_line_item_has_item" CHECK(("product_id" IS NOT NULL AND "service_id" IS NULL) OR ("product_id" IS NULL AND "service_id" IS NOT NULL)),
	CONSTRAINT "chk_sales_line_item_non_negative" CHECK("line_number" > 0 AND "quantity" > 0 AND "price" >= 0 AND "discount_percent" >= 0 AND "discount_percent" <= 10000 AND "discount_amount" >= 0 AND "tax_rate" >= 0)
);
--> statement-breakpoint
CREATE TABLE `sales_document` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`customer_id` text NOT NULL,
	`customer_billing_address_id` text NOT NULL,
	`customer_shipping_address_id` text NOT NULL,
	`billing_address_id` text NOT NULL,
	`shipping_address_id` text NOT NULL,
	`warehouse_id` text,
	`terms_id` text,
	`journal_id` text,
	`parent_doc_id` text,
	`type` text NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`date` integer NOT NULL,
	`delivery_date` integer,
	`due_date` integer,
	`number` text NOT NULL,
	`is_reverse_charge` integer DEFAULT false NOT NULL,
	`reference_doc` text,
	`reference_num` text,
	`remarks` text,
	`posted_at` integer,
	`posted_by` text,
	`voided_at` integer,
	`void_reason` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_sales_document_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_sales_document_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`),
	CONSTRAINT `fk_sales_document_customer_billing_address_id_customer_addresses_id_fk` FOREIGN KEY (`customer_billing_address_id`) REFERENCES `customer_addresses`(`id`),
	CONSTRAINT `fk_sales_document_customer_shipping_address_id_customer_addresses_id_fk` FOREIGN KEY (`customer_shipping_address_id`) REFERENCES `customer_addresses`(`id`),
	CONSTRAINT `fk_sales_document_billing_address_id_organization_addresses_id_fk` FOREIGN KEY (`billing_address_id`) REFERENCES `organization_addresses`(`id`),
	CONSTRAINT `fk_sales_document_shipping_address_id_organization_addresses_id_fk` FOREIGN KEY (`shipping_address_id`) REFERENCES `organization_addresses`(`id`),
	CONSTRAINT `fk_sales_document_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_sales_document_terms_id_sales_terms_id_fk` FOREIGN KEY (`terms_id`) REFERENCES `sales_terms`(`id`),
	CONSTRAINT `fk_sales_document_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_sales_doc_number_per_org_type` UNIQUE(`organization_id`,`type`,`number`),
	CONSTRAINT "chk_sales_docs_posted_timestamp" CHECK("status" != 'POSTED' OR "posted_at" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `sales_terms` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`for_doc_type` text,
	`title` text NOT NULL,
	`terms` text NOT NULL,
	`is_default` integer DEFAULT false NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_sales_terms_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_sales_terms_title_per_org` UNIQUE(`organization_id`,`title`)
);
--> statement-breakpoint
CREATE TABLE `asset_depreciation_rules` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`method` text DEFAULT 'WRITTEN_DOWN_VALUE' NOT NULL,
	`frequency` text DEFAULT 'MONTHLY' NOT NULL,
	`depreciation_rate` integer DEFAULT 0 NOT NULL,
	`useful_life_months` integer,
	`salvage_value_percent` integer DEFAULT 0 NOT NULL,
	`asset_account_id` text NOT NULL,
	`accumulated_depreciation_account_id` text NOT NULL,
	`depreciation_expense_account_id` text NOT NULL,
	`is_active` integer DEFAULT true NOT NULL,
	`description` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_asset_depreciation_rules_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_asset_depreciation_rules_asset_account_id_accounts_id_fk` FOREIGN KEY (`asset_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_asset_depreciation_rules_accumulated_depreciation_account_id_accounts_id_fk` FOREIGN KEY (`accumulated_depreciation_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_asset_depreciation_rules_depreciation_expense_account_id_accounts_id_fk` FOREIGN KEY (`depreciation_expense_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_dep_rule_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_dep_rule_code_per_org` UNIQUE(`organization_id`,`code`),
	CONSTRAINT "chk_asset_dep_rules_bounds" CHECK("depreciation_rate" >= 0 AND "depreciation_rate" <= 10000 AND "salvage_value_percent" >= 0 AND "salvage_value_percent" <= 10000 AND ("useful_life_months" IS NULL OR "useful_life_months" > 0))
);
--> statement-breakpoint
CREATE TABLE `asset_depreciation_schedules` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`asset_id` text NOT NULL,
	`journal_id` text,
	`period_start_date` integer NOT NULL,
	`period_end_date` integer NOT NULL,
	`posting_date` integer NOT NULL,
	`method` text NOT NULL,
	`rate_bps` integer DEFAULT 0 NOT NULL,
	`opening_book_value` integer NOT NULL,
	`depreciation_amount` integer NOT NULL,
	`closing_book_value` integer NOT NULL,
	`status` text DEFAULT 'PLANNED' NOT NULL,
	`posted_at` integer,
	`remarks` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_asset_depreciation_schedules_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_asset_depreciation_schedules_asset_id_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_asset_depreciation_schedules_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_dep_schedule_asset_period` UNIQUE(`asset_id`,`period_start_date`,`period_end_date`),
	CONSTRAINT "chk_dep_schedule_amounts" CHECK("opening_book_value" >= 0 AND "depreciation_amount" >= 0 AND "closing_book_value" >= 0 AND "period_start_date" <= "period_end_date"),
	CONSTRAINT "chk_dep_schedule_posted_link" CHECK("status" != 'POSTED' OR "journal_id" IS NOT NULL)
);
--> statement-breakpoint
CREATE TABLE `asset_disposals` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`asset_id` text NOT NULL CONSTRAINT `uq_disposal_per_asset` UNIQUE,
	`disposal_type` text NOT NULL,
	`disposal_date` integer NOT NULL,
	`gross_cost_at_disposal` integer NOT NULL,
	`accumulated_depreciation_at_disposal` integer NOT NULL,
	`net_book_value` integer NOT NULL,
	`proceeds_amount` integer DEFAULT 0 NOT NULL,
	`disposal_expenses` integer DEFAULT 0 NOT NULL,
	`gain_or_loss_amount` integer DEFAULT 0 NOT NULL,
	`gain_or_loss_account_id` text,
	`journal_id` text,
	`sales_doc_id` text,
	`sales_doc_line_item_id` text,
	`reason` text,
	`remarks` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_asset_disposals_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_asset_disposals_asset_id_assets_id_fk` FOREIGN KEY (`asset_id`) REFERENCES `assets`(`id`),
	CONSTRAINT `fk_asset_disposals_gain_or_loss_account_id_accounts_id_fk` FOREIGN KEY (`gain_or_loss_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_asset_disposals_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `fk_asset_disposals_sales_doc_id_sales_document_id_fk` FOREIGN KEY (`sales_doc_id`) REFERENCES `sales_document`(`id`),
	CONSTRAINT `fk_asset_disposals_sales_doc_line_item_id_sales_doc_line_items_id_fk` FOREIGN KEY (`sales_doc_line_item_id`) REFERENCES `sales_doc_line_items`(`id`),
	CONSTRAINT "chk_asset_disposals_non_negative" CHECK("gross_cost_at_disposal" >= 0 AND "accumulated_depreciation_at_disposal" >= 0 AND "net_book_value" >= 0 AND "proceeds_amount" >= 0 AND "disposal_expenses" >= 0)
);
--> statement-breakpoint
CREATE TABLE `assets` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`parent_id` text,
	`asset_code` text NOT NULL,
	`name` text NOT NULL,
	`serial_number` text,
	`warehouse_id` text,
	`location_address_id` text,
	`purchase_doc_id` text,
	`purchase_line_item_id` text,
	`purchase_journal_id` text,
	`purchase_date` integer NOT NULL,
	`capitalized_date` integer NOT NULL,
	`purchase_cost` integer NOT NULL,
	`salvage_value` integer DEFAULT 0 NOT NULL,
	`depreciation_rule_id` text NOT NULL,
	`depreciation_method` text,
	`depreciation_frequency` text,
	`depreciation_rate` integer,
	`useful_life_months` integer,
	`asset_account_id` text NOT NULL,
	`accumulated_depreciation_account_id` text NOT NULL,
	`depreciation_expense_account_id` text NOT NULL,
	`accumulated_depreciation` integer DEFAULT 0 NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`disposed_at` integer,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_assets_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_assets_parent_id_assets_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `assets`(`id`),
	CONSTRAINT `fk_assets_warehouse_id_warehouses_id_fk` FOREIGN KEY (`warehouse_id`) REFERENCES `warehouses`(`id`),
	CONSTRAINT `fk_assets_location_address_id_organization_addresses_id_fk` FOREIGN KEY (`location_address_id`) REFERENCES `organization_addresses`(`id`),
	CONSTRAINT `fk_assets_purchase_doc_id_purchase_document_id_fk` FOREIGN KEY (`purchase_doc_id`) REFERENCES `purchase_document`(`id`),
	CONSTRAINT `fk_assets_purchase_line_item_id_purchase_doc_line_items_id_fk` FOREIGN KEY (`purchase_line_item_id`) REFERENCES `purchase_doc_line_items`(`id`),
	CONSTRAINT `fk_assets_purchase_journal_id_journals_id_fk` FOREIGN KEY (`purchase_journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `fk_assets_depreciation_rule_id_asset_depreciation_rules_id_fk` FOREIGN KEY (`depreciation_rule_id`) REFERENCES `asset_depreciation_rules`(`id`),
	CONSTRAINT `fk_assets_asset_account_id_accounts_id_fk` FOREIGN KEY (`asset_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_assets_accumulated_depreciation_account_id_accounts_id_fk` FOREIGN KEY (`accumulated_depreciation_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `fk_assets_depreciation_expense_account_id_accounts_id_fk` FOREIGN KEY (`depreciation_expense_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_asset_code_per_org` UNIQUE(`organization_id`,`asset_code`),
	CONSTRAINT "chk_assets_amounts" CHECK("purchase_cost" >= 0 AND "salvage_value" >= 0 AND "accumulated_depreciation" >= 0 AND "salvage_value" <= "purchase_cost"),
	CONSTRAINT "chk_assets_overrides" CHECK(("depreciation_rate" IS NULL OR ("depreciation_rate" >= 0 AND "depreciation_rate" <= 10000)) AND ("useful_life_months" IS NULL OR "useful_life_months" > 0))
);
--> statement-breakpoint
CREATE TABLE `departments` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`parent_id` text,
	`code` text,
	`name` text NOT NULL,
	`description` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_departments_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_departments_parent_id_departments_id_fk` FOREIGN KEY (`parent_id`) REFERENCES `departments`(`id`),
	CONSTRAINT `uq_department_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_department_code_per_org` UNIQUE(`organization_id`,`code`)
);
--> statement-breakpoint
CREATE TABLE `employee_salary_assignments` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`salary_structure_id` text NOT NULL,
	`base_amount` integer DEFAULT 0 NOT NULL,
	`effective_from` integer NOT NULL,
	`effective_to` integer,
	`is_active` integer DEFAULT true NOT NULL,
	`remarks` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_employee_salary_assignments_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_employee_salary_assignments_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_employee_salary_assignments_salary_structure_id_salary_structures_id_fk` FOREIGN KEY (`salary_structure_id`) REFERENCES `salary_structures`(`id`),
	CONSTRAINT "chk_emp_sal_assign_amounts_and_dates" CHECK("base_amount" >= 0 AND ("effective_to" IS NULL OR "effective_from" <= "effective_to"))
);
--> statement-breakpoint
CREATE TABLE `employees` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`department_id` text,
	`reporting_manager_id` text,
	`employee_code` text NOT NULL,
	`salutation` text,
	`first_name` text NOT NULL,
	`middle_name` text,
	`last_name` text NOT NULL,
	`designation` text,
	`email_address` text,
	`contact_number` text,
	`date_of_birth` integer,
	`date_of_joining` integer NOT NULL,
	`date_of_leaving` integer,
	`employment_type` text DEFAULT 'FULL_TIME' NOT NULL,
	`status` text DEFAULT 'ACTIVE' NOT NULL,
	`bank_account_name` text,
	`bank_account_number` text,
	`bank_ifsc_code` text,
	`pan_number` text,
	`uan_number` text,
	`esic_number` text,
	`payable_account_id` text,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_employees_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_employees_department_id_departments_id_fk` FOREIGN KEY (`department_id`) REFERENCES `departments`(`id`),
	CONSTRAINT `fk_employees_reporting_manager_id_employees_id_fk` FOREIGN KEY (`reporting_manager_id`) REFERENCES `employees`(`id`),
	CONSTRAINT `fk_employees_payable_account_id_accounts_id_fk` FOREIGN KEY (`payable_account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT `uq_employee_code_per_org` UNIQUE(`organization_id`,`employee_code`),
	CONSTRAINT "chk_employees_employment_dates" CHECK("date_of_leaving" IS NULL OR "date_of_joining" <= "date_of_leaving")
);
--> statement-breakpoint
CREATE TABLE `payroll_runs` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`journal_id` text,
	`run_number` text NOT NULL,
	`period_start_date` integer NOT NULL,
	`period_end_date` integer NOT NULL,
	`posting_date` integer NOT NULL,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`gross_earnings_amount` integer DEFAULT 0 NOT NULL,
	`total_deductions_amount` integer DEFAULT 0 NOT NULL,
	`net_payable_amount` integer DEFAULT 0 NOT NULL,
	`employer_contributions_amount` integer DEFAULT 0 NOT NULL,
	`posted_at` integer,
	`notes` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_payroll_runs_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_payroll_runs_journal_id_journals_id_fk` FOREIGN KEY (`journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_payroll_run_number_per_org` UNIQUE(`organization_id`,`run_number`),
	CONSTRAINT "chk_payroll_runs_dates_and_totals" CHECK("period_start_date" <= "period_end_date" AND "gross_earnings_amount" >= 0 AND "total_deductions_amount" >= 0 AND "net_payable_amount" >= 0 AND "employer_contributions_amount" >= 0),
	CONSTRAINT "chk_payroll_runs_posted_link" CHECK("status" != 'POSTED' OR ("posted_at" IS NOT NULL AND "journal_id" IS NOT NULL))
);
--> statement-breakpoint
CREATE TABLE `payslip_components` (
	`id` text PRIMARY KEY,
	`payslip_id` text NOT NULL,
	`account_id` text NOT NULL,
	`name` text NOT NULL,
	`component_type` text NOT NULL,
	`amount` integer NOT NULL,
	`sort_order` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_payslip_components_payslip_id_payslips_id_fk` FOREIGN KEY (`payslip_id`) REFERENCES `payslips`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_payslip_components_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT "chk_payslip_comp_positive" CHECK("amount" >= 0 AND "sort_order" > 0)
);
--> statement-breakpoint
CREATE TABLE `payslips` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`payroll_run_id` text NOT NULL,
	`employee_id` text NOT NULL,
	`salary_structure_id` text,
	`payment_journal_id` text,
	`status` text DEFAULT 'DRAFT' NOT NULL,
	`working_days` integer DEFAULT 0 NOT NULL,
	`paid_days` integer DEFAULT 0 NOT NULL,
	`lop_days` integer DEFAULT 0 NOT NULL,
	`gross_earnings` integer DEFAULT 0 NOT NULL,
	`total_deductions` integer DEFAULT 0 NOT NULL,
	`net_pay` integer DEFAULT 0 NOT NULL,
	`employer_contributions` integer DEFAULT 0 NOT NULL,
	`paid_at` integer,
	`payment_reference` text,
	`remarks` text,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_payslips_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_payslips_payroll_run_id_payroll_runs_id_fk` FOREIGN KEY (`payroll_run_id`) REFERENCES `payroll_runs`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_payslips_employee_id_employees_id_fk` FOREIGN KEY (`employee_id`) REFERENCES `employees`(`id`),
	CONSTRAINT `fk_payslips_salary_structure_id_salary_structures_id_fk` FOREIGN KEY (`salary_structure_id`) REFERENCES `salary_structures`(`id`),
	CONSTRAINT `fk_payslips_payment_journal_id_journals_id_fk` FOREIGN KEY (`payment_journal_id`) REFERENCES `journals`(`id`),
	CONSTRAINT `uq_payslip_per_run_employee` UNIQUE(`payroll_run_id`,`employee_id`),
	CONSTRAINT "chk_payslips_days_and_amounts" CHECK("working_days" >= 0 AND "paid_days" >= 0 AND "lop_days" >= 0 AND "gross_earnings" >= 0 AND "total_deductions" >= 0 AND "net_pay" >= 0 AND "employer_contributions" >= 0)
);
--> statement-breakpoint
CREATE TABLE `salary_structure_components` (
	`id` text PRIMARY KEY,
	`salary_structure_id` text NOT NULL,
	`account_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`component_type` text NOT NULL,
	`calculation_type` text DEFAULT 'FIXED' NOT NULL,
	`value` integer DEFAULT 0 NOT NULL,
	`is_taxable` integer DEFAULT true NOT NULL,
	`sort_order` integer DEFAULT 1 NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_salary_structure_components_salary_structure_id_salary_structures_id_fk` FOREIGN KEY (`salary_structure_id`) REFERENCES `salary_structures`(`id`) ON DELETE CASCADE,
	CONSTRAINT `fk_salary_structure_components_account_id_accounts_id_fk` FOREIGN KEY (`account_id`) REFERENCES `accounts`(`id`),
	CONSTRAINT "chk_salary_comp_non_negative" CHECK("value" >= 0 AND "sort_order" > 0),
	CONSTRAINT "chk_salary_comp_percent_bounds" CHECK("calculation_type" = 'FIXED' OR "value" <= 10000)
);
--> statement-breakpoint
CREATE TABLE `salary_structures` (
	`id` text PRIMARY KEY,
	`organization_id` text NOT NULL,
	`name` text NOT NULL,
	`code` text,
	`pay_frequency` text DEFAULT 'MONTHLY' NOT NULL,
	`description` text,
	`is_active` integer DEFAULT true NOT NULL,
	`created_at` integer NOT NULL,
	`updated_at` integer NOT NULL,
	CONSTRAINT `fk_salary_structures_organization_id_organizations_id_fk` FOREIGN KEY (`organization_id`) REFERENCES `organizations`(`id`) ON DELETE CASCADE,
	CONSTRAINT `uq_salary_structure_name_per_org` UNIQUE(`organization_id`,`name`),
	CONSTRAINT `uq_salary_structure_code_per_org` UNIQUE(`organization_id`,`code`)
);
--> statement-breakpoint
CREATE INDEX `idx_org_members_org_active` ON `organization_members` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_org_members_user` ON `organization_members` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_role_perms_org_role` ON `role_permissions` (`organization_id`,`role_id`);--> statement-breakpoint
CREATE INDEX `idx_role_perms_module_table` ON `role_permissions` (`organization_id`,`module`,`table_name`);--> statement-breakpoint
CREATE INDEX `idx_roles_org_active` ON `roles` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_sessions_user_id` ON `sessions` (`user_id`);--> statement-breakpoint
CREATE INDEX `idx_sessions_expires_at` ON `sessions` (`expires_at`);--> statement-breakpoint
CREATE INDEX `idx_user_perm_overrides_org_user` ON `user_permission_overrides` (`organization_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_user_roles_org_user` ON `user_role_assignments` (`organization_id`,`user_id`);--> statement-breakpoint
CREATE INDEX `idx_users_status` ON `users` (`status`);--> statement-breakpoint
CREATE INDEX `idx_users_email` ON `users` (`email`);--> statement-breakpoint
CREATE INDEX `idx_accounts_org_type` ON `accounts` (`organization_id`,`type`);--> statement-breakpoint
CREATE INDEX `idx_accounts_parent` ON `accounts` (`parent_id`);--> statement-breakpoint
CREATE INDEX `idx_journal_entries_journal_id` ON `journal_entries` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_journal_entries_account_id` ON `journal_entries` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_journals_org_date` ON `journals` (`organization_id`,`date`);--> statement-breakpoint
CREATE INDEX `idx_journals_org_status` ON `journals` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_tax_components_tax_id` ON `tax_components` (`tax_id`);--> statement-breakpoint
CREATE INDEX `idx_taxes_org_active` ON `taxes` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_product_stock_product_wh` ON `product_stock` (`product_id`,`warehouse_id`);--> statement-breakpoint
CREATE INDEX `idx_products_org_active` ON `products` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_services_org_active` ON `services` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_stock_movements_org_date` ON `stock_movements` (`organization_id`,`movement_date`);--> statement-breakpoint
CREATE INDEX `idx_stock_movements_product` ON `stock_movements` (`product_id`);--> statement-breakpoint
CREATE INDEX `idx_warehouses_org_active` ON `warehouses` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_customers_org_name` ON `customers` (`organization_id`,`name`);--> statement-breakpoint
CREATE INDEX `idx_vendors_org_name` ON `vendors` (`organization_id`,`name`);--> statement-breakpoint
CREATE INDEX `idx_purchase_line_items_doc_id` ON `purchase_doc_line_items` (`purchase_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_line_items_product_id` ON `purchase_doc_line_items` (`product_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_line_items_service_id` ON `purchase_doc_line_items` (`service_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_line_items_account_id` ON `purchase_doc_line_items` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_line_items_stock_id` ON `purchase_doc_line_items` (`product_stock_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_docs_org_date` ON `purchase_document` (`organization_id`,`date`);--> statement-breakpoint
CREATE INDEX `idx_purchase_docs_org_vendor` ON `purchase_document` (`organization_id`,`vendor_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_docs_org_status_type` ON `purchase_document` (`organization_id`,`status`,`type`);--> statement-breakpoint
CREATE INDEX `idx_purchase_docs_journal_id` ON `purchase_document` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_docs_parent_doc_id` ON `purchase_document` (`parent_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_purchase_terms_org_doc_type` ON `purchase_terms` (`organization_id`,`for_doc_type`);--> statement-breakpoint
CREATE INDEX `idx_sales_line_items_doc_id` ON `sales_doc_line_items` (`sales_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_line_items_product_id` ON `sales_doc_line_items` (`product_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_line_items_service_id` ON `sales_doc_line_items` (`service_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_line_items_account_id` ON `sales_doc_line_items` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_line_items_stock_id` ON `sales_doc_line_items` (`product_stock_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_docs_org_date` ON `sales_document` (`organization_id`,`date`);--> statement-breakpoint
CREATE INDEX `idx_sales_docs_org_customer` ON `sales_document` (`organization_id`,`customer_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_docs_org_status_type` ON `sales_document` (`organization_id`,`status`,`type`);--> statement-breakpoint
CREATE INDEX `idx_sales_docs_journal_id` ON `sales_document` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_docs_parent_doc_id` ON `sales_document` (`parent_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_sales_terms_org_doc_type` ON `sales_terms` (`organization_id`,`for_doc_type`);--> statement-breakpoint
CREATE INDEX `idx_asset_dep_rules_org_active` ON `asset_depreciation_rules` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_dep_schedule_org_status_date` ON `asset_depreciation_schedules` (`organization_id`,`status`,`posting_date`);--> statement-breakpoint
CREATE INDEX `idx_dep_schedule_asset_date` ON `asset_depreciation_schedules` (`asset_id`,`posting_date`);--> statement-breakpoint
CREATE INDEX `idx_dep_schedule_journal` ON `asset_depreciation_schedules` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_asset_disposals_org_date` ON `asset_disposals` (`organization_id`,`disposal_date`);--> statement-breakpoint
CREATE INDEX `idx_asset_disposals_org_type` ON `asset_disposals` (`organization_id`,`disposal_type`);--> statement-breakpoint
CREATE INDEX `idx_asset_disposals_journal` ON `asset_disposals` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_asset_disposals_sales_doc` ON `asset_disposals` (`sales_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_assets_org_status` ON `assets` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_assets_org_rule` ON `assets` (`organization_id`,`depreciation_rule_id`);--> statement-breakpoint
CREATE INDEX `idx_assets_purchase_doc` ON `assets` (`purchase_doc_id`);--> statement-breakpoint
CREATE INDEX `idx_assets_warehouse` ON `assets` (`warehouse_id`);--> statement-breakpoint
CREATE INDEX `idx_departments_org_active` ON `departments` (`organization_id`,`is_active`);--> statement-breakpoint
CREATE INDEX `idx_emp_sal_assign_org_employee` ON `employee_salary_assignments` (`organization_id`,`employee_id`,`effective_from`);--> statement-breakpoint
CREATE INDEX `idx_emp_sal_assign_structure` ON `employee_salary_assignments` (`salary_structure_id`);--> statement-breakpoint
CREATE INDEX `idx_employees_org_status` ON `employees` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_employees_org_department` ON `employees` (`organization_id`,`department_id`);--> statement-breakpoint
CREATE INDEX `idx_employees_org_name` ON `employees` (`organization_id`,`first_name`,`last_name`);--> statement-breakpoint
CREATE INDEX `idx_payroll_runs_org_period` ON `payroll_runs` (`organization_id`,`period_start_date`,`period_end_date`);--> statement-breakpoint
CREATE INDEX `idx_payroll_runs_org_status` ON `payroll_runs` (`organization_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_payroll_runs_journal` ON `payroll_runs` (`journal_id`);--> statement-breakpoint
CREATE INDEX `idx_payslip_comp_payslip_id` ON `payslip_components` (`payslip_id`);--> statement-breakpoint
CREATE INDEX `idx_payslip_comp_account_id` ON `payslip_components` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_payslips_org_employee` ON `payslips` (`organization_id`,`employee_id`);--> statement-breakpoint
CREATE INDEX `idx_payslips_run_status` ON `payslips` (`payroll_run_id`,`status`);--> statement-breakpoint
CREATE INDEX `idx_salary_comp_structure_id` ON `salary_structure_components` (`salary_structure_id`);--> statement-breakpoint
CREATE INDEX `idx_salary_comp_account_id` ON `salary_structure_components` (`account_id`);--> statement-breakpoint
CREATE INDEX `idx_salary_structures_org_active` ON `salary_structures` (`organization_id`,`is_active`);