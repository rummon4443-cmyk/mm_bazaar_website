begin;

insert into public.categories(name,icon_url,sort_order,is_active,parent_id)
select v.name,'',v.sort_order,true,null
from (values ('Gifts & Occasions',13),('Hair Care',14),('Books & Learning',15)) v(name,sort_order)
where not exists(select 1 from public.categories c where lower(c.name)=lower(v.name));

with c as (select id,name from public.categories)
insert into public.category_aliases(category_id,alias,normalized_alias)
select c.id,v.alias,lower(trim(v.alias))
from (values
 ('Gifts & Occasions','customized gift'),('Gifts & Occasions','photo mug'),('Gifts & Occasions','photo frame'),('Gifts & Occasions','personalized gift'),('Gifts & Occasions','birthday gift'),('Gifts & Occasions','anniversary gift'),
 ('Hair Care','hair essence'),('Hair Care','hair oil'),('Hair Care','hair serum'),('Hair Care','hair treatment'),('Hair Care','hair care products'),
 ('Books & Learning','learning book'),('Books & Learning','study book'),('Books & Learning','educational book'),('Books & Learning','children book')
) v(cat,alias)
join c on lower(c.name)=lower(v.cat)
where not exists(select 1 from public.category_aliases a where a.normalized_alias=lower(trim(v.alias)));

with c as (select id,name from public.categories)
insert into public.category_keywords(category_id,keyword,normalized_keyword,field_scope,weight)
select c.id,v.keyword,lower(trim(v.keyword)),v.scope,v.weight
from (values
 ('Gifts & Occasions','customize gift','both',4),('Gifts & Occasions','customized gift','both',4),('Gifts & Occasions','magic photo mug','both',4),('Gifts & Occasions','photo frame','both',4),('Gifts & Occasions','birthday gift','both',3),('Gifts & Occasions','anniversary gift','both',3),('Gifts & Occasions','birth details frame','both',4),('Gifts & Occasions','কাস্টমাইজড গিফট','both',4),('Gifts & Occasions','ফটো ফ্রেম','both',4),
 ('Hair Care','hair essence','both',4),('Hair Care','hair oil','both',4),('Hair Care','hair serum','both',4),('Hair Care','hair treatment','both',4),('Hair Care','hair care','both',3),('Hair Care','হেয়ার এসেন্স','both',4),('Hair Care','চুলের তেল','both',4),('Hair Care','hair oil applicator','both',4),('Hair Care','serum applicator comb','both',4),('Hair Care','hair oil comb','both',4),
 ('Books & Learning','learning book','both',4),('Books & Learning','study book','both',4),('Books & Learning','educational book','both',4),('Books & Learning','intellectual learning','both',4),('Books & Learning','বই','both',3),('Books & Learning','শিক্ষামূলক বই','both',4),
 ('Watches','poedagar','both',4),('Watches','wrist watch','both',4),('Watches','হাতঘড়ি','both',4),('Watches','ঘড়ি','both',4),('Watches','ঘড়ি','both',4),
 ('Baby Gear & Accessories','baby bouncer','both',4),('Baby Gear & Accessories','baby tent','both',4),('Baby Gear & Accessories','washable diaper','both',4),('Baby Gear & Accessories','diaper','both',3),('Baby Gear & Accessories','baby rocking chair','both',4),
 ('Women Fashion','ladies coat','both',4),('Women Fashion','ladies coats','both',4),('Women Fashion','over coat','both',3),('Women Fashion','nighty','both',4),('Women Fashion','nightie','both',4),('Women Fashion','shawl','both',4),('Women Fashion','garara','both',4),('Women Fashion','one piece','both',3),('Women Fashion','women pajama','both',4),('Women Fashion','গারারা','both',4),('Women Fashion','নাইটি','both',4),('Women Fashion','শাল','both',3),
 ('Man Fashion','mens hoodie','both',4),('Man Fashion','men hoodie','both',4),('Man Fashion','winter jacket','both',3),('Man Fashion','hoodie for men','both',4),('Man Fashion','mens t shirt','both',4),
 ('Sports & Fitness','hand grip','both',4),('Sports & Fitness','foam coated hand grip','both',4),('Sports & Fitness','sweat slim belt','both',4),('Sports & Fitness','abdominal trainer','both',4),('Sports & Fitness','body shaper belt','both',3),('Sports & Fitness','football boots','both',3),
 ('Health & Wellness','weight gain supplement','both',4),('Health & Wellness','nutrition milk','both',4),('Health & Wellness','supplement','both',3),('Health & Wellness','nebulizer','both',4),('Health & Wellness','digital weight scale','both',3),('Health & Wellness','wrist brace','both',4),('Health & Wellness','finger support brace','both',4),('Health & Wellness','massage pillow','both',4),
 ('Personal Care Appliances','blackhead remover','both',4),('Personal Care Appliances','blackhead remover vacuum','both',4),('Personal Care Appliances','electric blackhead remover','both',4),('Personal Care Appliances','face cleaner device','both',3),('Personal Care Appliances','hair remover vacuum','both',3),
 ('Home Appliances','steamer iron','both',4),('Home Appliances','electric steamer','both',4),('Home Appliances','handheld steamer','both',4),
 ('Mobile & Accessories','phone desktop holder','both',4),('Mobile & Accessories','phone stand','both',3),('Mobile & Accessories','desktop phone holder','both',4),
 ('Stationery','book cover','both',3),('Stationery','transparent book cover','both',4),
 ('Kitchen Items','lunch box','both',4),('Kitchen Items','rice washing bowl','both',4)
) v(cat,keyword,scope,weight)
join c on lower(c.name)=lower(v.cat)
where not exists(select 1 from public.category_keywords k where k.category_id=c.id and k.normalized_keyword=lower(trim(v.keyword)) and k.field_scope=v.scope);

with ranked as (
 select id,row_number() over(order by lower(name))::integer sort_order
 from public.categories
)
update public.categories c set sort_order=r.sort_order
from ranked r where r.id=c.id;

commit;
