-- Zero Hunger seed data (SAMPLE / FICTIONAL)
-- Run after schema.sql and rls_policies.sql.
-- NOTE: Auth users must be created via Supabase Auth (sign up / admin API). This seed inserts
-- profile/role records and domain data assuming those auth user IDs exist.
-- For local demo without real auth users, the app also includes a local in-memory fallback mode.

-- You can replace these UUIDs with real auth.users IDs after creating accounts in Supabase Auth.
-- Admin:    11111111-1111-1111-1111-111111111111
-- Donors:   22222222-2222-2222-2222-222222222201 .. 206
-- Receivers:33333333-3333-3333-3333-333333333301 .. 306

insert into public.profiles (id, role, full_name, email, phone, city, address, is_verified, verification_status) values
('11111111-1111-1111-1111-111111111111','admin','System Admin','admin@zerohunger.local','+92-300-0000001','Islamabad','Zero Hunger HQ (demo)', true, 'approved')
on conflict (id) do nothing;

insert into public.profiles (id, role, full_name, email, phone, city, address, is_verified, verification_status) values
('22222222-2222-2222-2222-222222222201','donor','Ali Raza','donor1@zerohunger.demo','+92-300-1000001','Islamabad','F-7 Markaz, Islamabad', true,'approved'),
('22222222-2222-2222-2222-222222222202','donor','Sara Khan','donor2@zerohunger.demo','+92-300-1000002','Rawalpindi','Saddar, Rawalpindi', true,'approved'),
('22222222-2222-2222-2222-222222222203','donor','Usman Malik','donor3@zerohunger.demo','+92-300-1000003','Lahore','Gulberg III, Lahore', true,'approved'),
('22222222-2222-2222-2222-222222222204','donor','Hina Noor','donor4@zerohunger.demo','+92-321-1000004','Islamabad','I-8, Islamabad', false,'pending'),
('22222222-2222-2222-2222-222222222205','donor','Bilal Ahmed','donor5@zerohunger.demo','+92-333-1000005','Lahore','Johar Town, Lahore', true,'approved'),
('22222222-2222-2222-2222-222222222206','donor','Fatima Zahra','donor6@zerohunger.demo','+92-345-1000006','Rawalpindi','Commercial Market, Rawalpindi', true,'approved')
on conflict (id) do nothing;

insert into public.donors (id, business_name, owner_name, business_category, business_description) values
('22222222-2222-2222-2222-222222222201','Green Leaf Restaurant','Ali Raza','Restaurant','Pakistani restaurant with daily surplus meals (sample).'),
('22222222-2222-2222-2222-222222222202','City Bakery','Sara Khan','Bakery','Fresh bakery items; donates unsold same-day goods (sample).'),
('22222222-2222-2222-2222-222222222203','Lahore Harvest Hotel','Usman Malik','Hotel','Hotel kitchen surplus from events (sample).'),
('22222222-2222-2222-2222-222222222204','FreshMart Grocery','Hina Noor','Grocery Store','Packaged and produce surplus (sample).'),
('22222222-2222-2222-2222-222222222205','Spice Garden','Bilal Ahmed','Restaurant','Family restaurant donating cooked meals (sample).'),
('22222222-2222-2222-2222-222222222206','Daily Bites Cafe','Fatima Zahra','Cafe','Cafe sandwiches and bakery surplus (sample).')
on conflict (id) do nothing;

insert into public.profiles (id, role, full_name, email, phone, city, address, is_verified, verification_status) values
('33333333-3333-3333-3333-333333333301','receiver','Ayesha Siddiqi','receiver1@zerohunger.demo','+92-300-2000001','Islamabad','G-11, Islamabad', true,'approved'),
('33333333-3333-3333-3333-333333333302','receiver','Imran Shah','receiver2@zerohunger.demo','+92-300-2000002','Rawalpindi','Dhoke Khabba, Rawalpindi', true,'approved'),
('33333333-3333-3333-3333-333333333303','receiver','Nadia Bano','receiver3@zerohunger.demo','+92-300-2000003','Lahore','Model Town, Lahore', true,'approved'),
('33333333-3333-3333-3333-333333333304','receiver','Khalid Mehmood','receiver4@zerohunger.demo','+92-322-2000004','Islamabad','Tarnol, Islamabad', false,'pending'),
('33333333-3333-3333-3333-333333333305','receiver','Mariam Ali','receiver5@zerohunger.demo','+92-333-2000005','Lahore','Faisal Town, Lahore', true,'approved'),
('33333333-3333-3333-3333-333333333306','receiver','Zain Abbas','receiver6@zerohunger.demo','+92-344-2000006','Rawalpindi','Pir Wadhai, Rawalpindi', true,'approved')
on conflict (id) do nothing;

insert into public.receivers (id, organization_name, contact_person, receiver_type, description, people_served) values
('33333333-3333-3333-3333-333333333301','Hope Community Kitchen','Ayesha Siddiqi','Community Kitchen','Serves daily meals to low-income families (sample).',120),
('33333333-3333-3333-3333-333333333302','Care Welfare Center','Imran Shah','Welfare Organization','Community support center (sample).',80),
('33333333-3333-3333-3333-333333333303','Bright Future Orphanage','Nadia Bano','Orphanage','Orphanage home (sample).',60),
('33333333-3333-3333-3333-333333333304','Tarnol Relief Group','Khalid Mehmood','NGO','Local relief volunteers (sample).',45),
('33333333-3333-3333-3333-333333333305','Family Support Network','Mariam Ali','Welfare Organization','Food support for families (sample).',90),
('33333333-3333-3333-3333-333333333306','Street Meals Initiative','Zain Abbas','Community Kitchen','Distributes meals in Rawalpindi (sample).',150)
on conflict (id) do nothing;

-- 15 sample donations (fictional)
insert into public.donations (id, donor_id, food_name, category, description, quantity, remaining_quantity, quantity_unit, preparation_time, safe_collection_deadline, pickup_address, city, allergen_information, storage_requirements, is_vegetarian, food_safety_confirmed, status) values
('44444444-4444-4444-4444-444444444401','22222222-2222-2222-2222-222222222201','Chicken Biryani','Cooked meals','Fresh biryani from lunch service (sample).',40,40,'servings', now() - interval '2 hours', now() + interval '6 hours','F-7 Markaz, Islamabad','Islamabad','Contains dairy','Keep hot above 60C',false,true,'available'),
('44444444-4444-4444-4444-444444444402','22222222-2222-2222-2222-222222222201','Vegetable Pulao','Cooked meals','Vegetarian rice dish (sample).',25,25,'servings', now() - interval '1 hour', now() + interval '5 hours','F-7 Markaz, Islamabad','Islamabad','None known','Keep covered and warm',true,true,'available'),
('44444444-4444-4444-4444-444444444403','22222222-2222-2222-2222-222222222202','Bread Loaves','Bakery products','Same-day bread loaves (sample).',30,20,'packs', now() - interval '3 hours', now() + interval '20 hours','Saddar, Rawalpindi','Rawalpindi','Gluten','Room temperature',true,true,'partially_reserved'),
('44444444-4444-4444-4444-444444444404','22222222-2222-2222-2222-222222222202',' assorted Pastries','Bakery products','Assorted pastries (sample).',18,18,'boxes', now() - interval '2 hours', now() + interval '10 hours','Saddar, Rawalpindi','Rawalpindi','Eggs, dairy, gluten','Keep cool',false,true,'available'),
('44444444-4444-4444-4444-444444444405','22222222-2222-2222-2222-222222222203','Mixed Fruit Trays','Fruits','Fresh cut fruit trays (sample).',12,12,'trays', now() - interval '1 hour', now() + interval '8 hours','Gulberg III, Lahore','Lahore','None','Refrigerate',true,true,'available'),
('44444444-4444-4444-4444-444444444406','22222222-2222-2222-2222-222222222203','Daal and Rice','Cooked meals','Event surplus meal packs (sample).',60,0,'servings', now() - interval '4 hours', now() + interval '4 hours','Gulberg III, Lahore','Lahore','None','Keep hot',true,true,'completed'),
('44444444-4444-4444-4444-444444444407','22222222-2222-2222-2222-222222222204','Milk Cartons','Dairy products','Sealed milk cartons (sample).',20,20,'cartons', now() - interval '5 hours', now() + interval '48 hours','I-8, Islamabad','Islamabad','Dairy','Refrigerate',true,true,'available'),
('44444444-4444-4444-4444-444444444408','22222222-2222-2222-2222-222222222204','Vegetable Box','Vegetables','Mixed seasonal vegetables (sample).',15,15,'boxes', now() - interval '6 hours', now() + interval '36 hours','I-8, Islamabad','Islamabad','None','Cool dry place',true,true,'available'),
('44444444-4444-4444-4444-444444444409','22222222-2222-2222-2222-222222222205','Chicken Karahi','Cooked meals','Cooked karahi portions (sample).',35,35,'servings', now() - interval '1 hour', now() + interval '5 hours','Johar Town, Lahore','Lahore','May contain dairy','Keep hot',false,true,'available'),
('44444444-4444-4444-4444-444444444410','22222222-2222-2222-2222-222222222205','Roti Packs','Bakery products','Fresh roti packs (sample).',50,50,'packs', now() - interval '30 minutes', now() + interval '7 hours','Johar Town, Lahore','Lahore','Gluten','Keep wrapped',true,true,'available'),
('44444444-4444-4444-4444-444444444411','22222222-2222-2222-2222-222222222206','Sandwich Platters','Packaged food','Sealed sandwich platters (sample).',10,10,'platters', now() - interval '1 hour', now() + interval '9 hours','Commercial Market, Rawalpindi','Rawalpindi','Gluten, eggs','Refrigerate',false,true,'available'),
('44444444-4444-4444-4444-444444444412','22222222-2222-2222-2222-222222222206','Banana Crates','Fruits','Fresh bananas (sample).',8,8,'crates', now() - interval '2 hours', now() + interval '30 hours','Commercial Market, Rawalpindi','Rawalpindi','None','Room temperature',true,true,'available'),
('44444444-4444-4444-4444-444444444413','22222222-2222-2222-2222-222222222201','Yogurt Cups','Dairy products','Sealed yogurt cups (sample).',24,24,'cups', now() - interval '2 hours', now() + interval '24 hours','F-7 Markaz, Islamabad','Islamabad','Dairy','Refrigerate',true,true,'available'),
('44444444-4444-4444-4444-444444444414','22222222-2222-2222-2222-222222222003','Seasonal Soup','Cooked meals','Expired demo item (sample).',20,20,'servings', now() - interval '10 hours', now() - interval '1 hour','Gulberg III, Lahore','Lahore','None','Keep hot',true,true,'expired'),
('44444444-4444-4444-4444-444444444415','22222222-2222-2222-2222-222222222205','Packaged Rice Meals','Packaged food','Sealed meal boxes (sample).',16,16,'boxes', now() - interval '2 hours', now() + interval '26 hours','Johar Town, Lahore','Lahore','May contain soy','Room temperature',false,true,'available')
on conflict (id) do nothing;

-- Note: donation 414 references donor 203's profile id in real setup; adjust donor_id to an existing donor if FK fails.
update public.donations set donor_id = '22222222-2222-2222-2222-222222222203' where id = '44444444-4444-4444-4444-444444444414';

-- 10 sample requests
insert into public.donation_requests (id, donation_id, receiver_id, requested_quantity, preferred_collection_time, message, status, approved_quantity) values
('55555555-5555-5555-5555-555555555501','44444444-4444-4444-4444-444444444401','33333333-3333-3333-3333-333333333301',10, now() + interval '2 hours','Can collect by van.','pending',null),
('55555555-5555-5555-5555-555555555502','44444444-4444-4444-4444-444444444403','33333333-3333-3333-3333-333333333302',10, now() + interval '3 hours','Needed for evening distribution.','approved',10),
('55555555-5555-5555-5555-555555555503','44444444-4444-4444-4444-444444444405','33333333-3333-3333-3333-333333333303',4, now() + interval '1 hour','For children meal.','pending',null),
('55555555-5555-5555-5555-555555555504','44444444-4444-4444-4444-444444444406','33333333-3333-3333-3333-333333333305',60, now() - interval '1 hour','Collected successfully.','collected',60),
('55555555-5555-5555-5555-555555555505','44444444-4444-4444-4444-444444444407','33333333-3333-3333-3333-333333333301',5, now() + interval '5 hours','Need refrigerated transport.','pending',null),
('55555555-5555-5555-5555-555555555506','44444444-4444-4444-4444-444444444409','33333333-3333-3333-3333-333333333303',15, now() + interval '2 hours','Please keep warm.','pending',null),
('55555555-5555-5555-5555-555555555507','44444444-4444-4444-4444-444444444411','33333333-3333-3333-3333-333333333306',3, now() + interval '4 hours','For shelter residents.','approved',3),
('55555555-5555-5555-5555-555555555508','44444444-4444-4444-4444-444444444412','33333333-3333-3333-3333-333333333302',2, now() + interval '6 hours','Will pick up today.','pending',null),
('55555555-5555-5555-5555-555555555509','44444444-4444-4444-4444-444444444410','33333333-3333-3333-3333-333333333305',20, now() + interval '3 hours','Can collect before dinner.','rejected',null),
('55555555-5555-5555-5555-555555555510','44444444-4444-4444-4444-444444444415','33333333-3333-3333-3333-333333333303',6, now() + interval '8 hours','Needed for tomorrow morning.','pending',null)
on conflict (id) do nothing;

insert into public.collections (request_id, donation_id, donor_id, receiver_id, collected_quantity, confirmed_by_donor, confirmed_by_receiver, collected_at)
values ('55555555-5555-5555-5555-555555555504','44444444-4444-4444-4444-444444444406','22222222-2222-2222-2222-222222222203','33333333-3333-3333-3333-333333333305',60,true,true, now() - interval '30 minutes')
on conflict (request_id) do nothing;

insert into public.notifications (user_id, title, message, type) values
('22222222-2222-2222-2222-222222222201','New request received','A receiver requested Chicken Biryani.','request'),
('33333333-3333-3333-3333-333333333302','Request approved','Your request for Bread Loaves was approved.','approval'),
('33333333-3333-3333-3333-333333333305','Collection completed','Thank you for confirming collection.','collection'),
('11111111-1111-1111-1111-111111111111','New registration','A new donor account is pending verification.','system');

insert into public.activity_logs (actor_id, actor_role, action, entity_type, details) values
('11111111-1111-1111-1111-111111111111','admin','seed_loaded','system','{"note":"Sample/demo data loaded for Zero Hunger"}'::jsonb),
('22222222-2222-2222-2222-222222222201','donor','create_donation','donation','{"food_name":"Chicken Biryani"}'::jsonb),
('33333333-3333-3333-3333-333333333301','receiver','create_request','donation_request','{"food_name":"Chicken Biryani"}'::jsonb);
