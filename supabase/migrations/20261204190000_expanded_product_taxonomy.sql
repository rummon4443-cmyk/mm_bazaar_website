begin;

-- Rename the old generic gym bucket without changing its stable category ID.
update public.categories
set name = 'Sports & Fitness'
where id = 'deb9cee5-678f-4831-b74c-43d3db548748'
  and name = 'gym accessories';

-- Add distinct product families that were missing from the original catalog.
insert into public.categories (name, icon_url, sort_order, is_active, parent_id)
select v.name, '', v.sort_order, true, null
from (values
 ('Baby Gear & Accessories',2),
 ('Personal Care Appliances',3),
 ('Health & Wellness',4),
 ('Home Appliances',5),
 ('Lighting & Outdoor',6),
 ('Audio & Video',7),
 ('Computer & Office',8),
 ('Toys & Games',9),
 ('Travel & Luggage',10),
 ('Automotive Accessories',11),
 ('Pet Supplies',12)
) as v(name,sort_order)
where not exists (select 1 from public.categories c where lower(c.name)=lower(v.name));

-- Baby blankets are baby equipment/bedding, not apparel.
delete from public.category_keywords k
using public.categories c
where k.category_id=c.id
  and lower(c.name)='baby fashion'
  and k.normalized_keyword='baby blanket';

insert into public.category_keywords(category_id,keyword,normalized_keyword,field_scope,weight)
select c.id,'baby blanket','baby blanket','both',4
from public.categories c
where lower(c.name)='baby gear & accessories'
and not exists(select 1 from public.category_keywords k where k.category_id=c.id and k.normalized_keyword='baby blanket');

insert into public.category_aliases(category_id,alias,normalized_alias)
select c.id,'baby blanket','baby blanket'
from public.categories c
where lower(c.name)='baby gear & accessories'
and not exists(select 1 from public.category_aliases a where a.normalized_alias='baby blanket');

-- Remove old cross-category keyword collisions before adding the corrected mappings.
delete from public.category_keywords k
using public.categories c
where (k.normalized_keyword='baby carrier' and c.id=k.category_id and lower(c.name)='baby fashion')
   or (k.normalized_keyword='trimmer' and c.id=k.category_id and lower(c.name)='sports & fitness')
   or (k.normalized_keyword in ('back support','posture support') and c.id=k.category_id and lower(c.name)='sports & fitness');

-- Move ambiguous keywords away from unrelated legacy categories.
update public.category_keywords k
set category_id = c.id
from public.categories c
where lower(c.name) = 'baby gear & accessories'
  and k.normalized_keyword = 'baby carrier';

update public.category_keywords k
set category_id = c.id
from public.categories c
where lower(c.name) = 'personal care appliances'
  and k.normalized_keyword = 'trimmer';

update public.category_keywords k
set category_id = c.id
from public.categories c
where lower(c.name) = 'health & wellness'
  and k.normalized_keyword in ('back support','posture support');

with c as (select id,name from public.categories)
insert into public.category_aliases(category_id,alias,normalized_alias)
select c.id,v.alias,lower(trim(v.alias))
from (values
 ('Baby Gear & Accessories','baby carrier'),('Baby Gear & Accessories','baby stroller'),('Baby Gear & Accessories','baby bouncer'),('Baby Gear & Accessories','baby feeding'),('Baby Gear & Accessories','baby care bag'),('Baby Gear & Accessories','baby tent'),('Baby Gear & Accessories','diaper bag'),
 ('Personal Care Appliances','hair dryer'),('Personal Care Appliances','hair straightener'),('Personal Care Appliances','hair curler'),('Personal Care Appliances','trimmer'),('Personal Care Appliances','shaver'),('Personal Care Appliances','facial cleansing brush'),('Personal Care Appliances','electric toothbrush'),
 ('Health & Wellness','medical support'),('Health & Wellness','knee support'),('Health & Wellness','back support'),('Health & Wellness','posture corrector'),('Health & Wellness','orthopedic support'),('Health & Wellness','massager'),('Health & Wellness','health care device'),
 ('Home Appliances','blender'),('Home Appliances','mixer'),('Home Appliances','egg beater'),('Home Appliances','yogurt maker'),('Home Appliances','water pump'),('Home Appliances','vacuum cleaner'),('Home Appliances','electric kettle'),
 ('Lighting & Outdoor','camping lantern'),('Lighting & Outdoor','led light'),('Lighting & Outdoor','flashlight'),('Lighting & Outdoor','emergency light'),('Lighting & Outdoor','outdoor lamp'),
 ('Audio & Video','microphone'),('Audio & Video','wireless microphone'),('Audio & Video','vlogging kit'),('Audio & Video','tripod'),('Audio & Video','ring light'),('Audio & Video','camera accessories'),
 ('Computer & Office','webcam'),('Computer & Office','computer accessories'),('Computer & Office','usb hub'),('Computer & Office','laptop stand'),('Computer & Office','printer accessories'),
 ('Toys & Games','toy'),('Toys & Games','kids toy'),('Toys & Games','building blocks'),('Toys & Games','doll'),('Toys & Games','puzzle'),
 ('Travel & Luggage','travel organizer'),('Travel & Luggage','luggage'),('Travel & Luggage','suitcase'),('Travel & Luggage','travel bag'),('Travel & Luggage','neck pillow'),
 ('Automotive Accessories','car accessory'),('Automotive Accessories','car charger'),('Automotive Accessories','car organizer'),('Automotive Accessories','motorcycle accessory'),
 ('Pet Supplies','pet toy'),('Pet Supplies','pet grooming'),('Pet Supplies','pet accessories')
) v(cat,alias)
join c on lower(c.name)=lower(v.cat)
where not exists (select 1 from public.category_aliases a where a.normalized_alias=lower(trim(v.alias)));

with c as (select id,name from public.categories)
insert into public.category_keywords(category_id,keyword,normalized_keyword,field_scope,weight)
select c.id,v.keyword,lower(trim(v.keyword)),v.scope,v.weight
from (values
 ('Baby Gear & Accessories','baby carrier','both',4),('Baby Gear & Accessories','baby stroller','both',4),('Baby Gear & Accessories','baby bouncer','both',4),('Baby Gear & Accessories','baby feeding','both',3),('Baby Gear & Accessories','baby care bag','both',4),('Baby Gear & Accessories','baby tent','both',3),('Baby Gear & Accessories','diaper bag','both',3),('Baby Gear & Accessories','বেবি ক্যারিয়ার','both',4),('Baby Gear & Accessories','বেবি বাউন্সার','both',4),
 ('Personal Care Appliances','hair dryer','both',4),('Personal Care Appliances','hair straightener','both',4),('Personal Care Appliances','hair curler','both',4),('Personal Care Appliances','trimmer','both',4),('Personal Care Appliances','shaver','both',4),('Personal Care Appliances','facial cleansing brush','both',4),('Personal Care Appliances','electric toothbrush','both',4),('Personal Care Appliances','eyebrow trimmer','both',4),
 ('Health & Wellness','knee support','both',4),('Health & Wellness','knee brace','both',4),('Health & Wellness','back support','both',4),('Health & Wellness','posture corrector','both',4),('Health & Wellness','orthopedic','both',4),('Health & Wellness','foot brace','both',4),('Health & Wellness','compression sleeve','both',4),('Health & Wellness','massager','both',3),('Health & Wellness','ear endoscope','both',4),('Health & Wellness','otoscope','both',4),('Health & Wellness','anti snoring','both',4),('Health & Wellness','acupressure','both',3),
 ('Home Appliances','blender','both',4),('Home Appliances','hand mixer','both',4),('Home Appliances','egg beater','both',4),('Home Appliances','yogurt maker','both',4),('Home Appliances','water pump','both',4),('Home Appliances','vacuum cleaner','both',4),('Home Appliances','electric kettle','both',4),('Home Appliances','electric appliance','both',3),
 ('Lighting & Outdoor','camping lantern','both',4),('Lighting & Outdoor','led lantern','both',4),('Lighting & Outdoor','flashlight','both',4),('Lighting & Outdoor','emergency light','both',4),('Lighting & Outdoor','outdoor lamp','both',4),('Lighting & Outdoor','solar light','both',4),
 ('Audio & Video','microphone','both',4),('Audio & Video','wireless microphone','both',4),('Audio & Video','vlogging kit','both',4),('Audio & Video','tripod','both',3),('Audio & Video','ring light','both',3),('Audio & Video','camera accessories','both',3),
 ('Computer & Office','webcam','both',4),('Computer & Office','usb hub','both',4),('Computer & Office','laptop stand','both',4),('Computer & Office','computer accessories','both',3),
 ('Toys & Games','toy','both',4),('Toys & Games','building blocks','both',4),('Toys & Games','doll','both',4),('Toys & Games','puzzle','both',4),
 ('Travel & Luggage','travel organizer','both',4),('Travel & Luggage','suitcase','both',4),('Travel & Luggage','luggage','both',4),('Travel & Luggage','neck pillow','both',3),
 ('Automotive Accessories','car accessory','both',4),('Automotive Accessories','car charger','both',4),('Automotive Accessories','car organizer','both',4),('Automotive Accessories','motorcycle accessory','both',4),
 ('Pet Supplies','pet toy','both',4),('Pet Supplies','pet grooming','both',4),('Pet Supplies','pet accessories','both',4)
) v(cat,keyword,scope,weight)
join c on lower(c.name)=lower(v.cat)
where not exists (
 select 1 from public.category_keywords k
 where k.category_id=c.id and k.normalized_keyword=lower(trim(v.keyword))
);

commit;
