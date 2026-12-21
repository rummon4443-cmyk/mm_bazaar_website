-- Refine natural-language intent expansion using the exact normalized Bengali
-- spellings produced by mmb_normalize_search. Avoid broad single-word aliases
-- that can pull in unrelated products (for example, kids' slippers for winter clothes).

create or replace function public.mmb_search_query_variants(p_query text)
returns text[]
language sql
immutable
parallel safe
set search_path to 'public', 'pg_temp'
as $function$
  with q as (
    select public.mmb_normalize_search(left(coalesce(p_query, ''), 120)) as term
  )
  select case
    when term = any(array[
      'শীতের জামা','শীতের কাপড','শীতের পোশাক','ঠান্ডার জামা',
      'শীতের জন্য জামা','শীতের ড্রেস','winter clothes','winter clothing','winter wear',
      'winter outfit','clothes for winter'
    ]) then array[
      term,'winter jacket','winter hoodie','winter sweater','winter coat',
      'thermal wear','winter sweatshirt','winter clothes','winter clothing',
      'winter wear','winter collection','sweatshirt for winter','hoodie for winter',
      'jacket for winter','শীতের জামা','শীতের পোশাক','হুডি','সোয়েটার','সোয়েটার','জ্যাকেট'
    ]
    when term = any(array[
      'বাচ্চাদের শীতের জামা','বাচ্চার শীতের পোশাক','শিশুর শীতের জামা',
      'baby winter clothes','kids winter clothes','baby winter wear'
    ]) then array[
      term,'baby winter','kids winter','baby hoodie set','winter romper',
      'baby winter romper','kids winter jacket','kids winter hoodie',
      'baby padding jacket','winter collection','সোনামণিদের শীতের পোশাক','বেবি হুডি'
    ]

    when term = any(array[
      'মেযেদের ব্যাগ','লেডিস ব্যাগ','নারীদের ব্যাগ',
      'ladies bag','women bag','women handbag','handbag for women'
    ]) then array[
      term,'ladies handbag','women handbag','shoulder bag','tote bag',
      'ladies shoulder bag','women tote bag','লেডিস হ্যান্ডব্যাগ','টোট ব্যাগ','শোল্ডার ব্যাগ'
    ]
    when term = any(array[
      'ঘর সাজানোর জিনিস','ঘর সাজানোর সামগ্রী','ঘরের সাজসজ্জা','বাসা সাজানোর জিনিস',
      'home decor','room decor','home decoration','decorative items'
    ]) then array[
      term,'home decor','room decor','wall decor','home accessories',
      'desk lamp','table lamp','wall lamp','decorative lamp','lantern',
      'home decoration','ঘর সাজানো','ডেকোরেশন','ডেস্ক ল্যাম্প','ওয়াল ল্যাম্প'
    ]
    when term = any(array[
      'ত্বকের যত্ন','মুখের যত্ন','স্কিনের যত্ন','skin care routine','skincare products',
      'skin care products'
    ]) then array[
      term,'skincare','skin care','face serum','face moisturizer','face cream',
      'face toner','face cleanser','face wash','sunscreen','ত্বকের যত্ন','ফেসওয়াশ','ফেস ক্রিম','সেরাম'
    ]
    when term = any(array[
      'চুলের যত্ন','চুলের জন্য','hair care products','haircare'
    ]) then array[
      term,'hair care','haircare','hair straightener','hair cream','hair serum',
      'hair oil','hair growth oil','চুলের যত্ন','হেয়ার কেয়ার'
    ]
    when term = any(array[
      'মোবাইলের জিনিস','মোবাইলের এক্সেসরিজ','ফোনের জিনিস','ফোনের এক্সেসরিজ',
      'mobile accessories','phone accessories'
    ]) then array[
      term,'mobile accessories','phone accessories','phone charger',
      'wireless earphone','wireless earbuds','phone holder','mobile phone',
      'মোবাইল','চার্জার','ইয়ারফোন','ফোন স্ট্যান্ড'
    ]
    when term = any(array[
      'উপহার','গিফট','উপহার সামগ্রী','কাউকে উপহার','gift ideas','gift item','gift items'
    ]) then array[
      term,'gift','gifts','present','gift set','customize gift','উপহার','গিফট'
    ]
    when term = any(array[
      'গলার গহনা','গলায় পরার গহনা','গলার চেইন','নেকলেস','necklace','necklaces'
    ]) then array[
      term,'necklace','jewelry','jewellery','chain necklace','pendant necklace',
      'গলার চেইন','হার','নেকলেস'
    ]

    when term = any(array['ঘড়ি','ঘড়ি','হাতঘড়ি','হাত ঘড়ি','ghori','ghodi','watch','watches','smartwatch','smart watch'])
      then array['ঘড়ি','ঘড়ি','হাতঘড়ি','ghori','ghodi','watch','watches','smartwatch','smart watch']
    when term = any(array['পাঞ্জাবি','পাঞ্জাবী','panjabi','punjabi','kurta'])
      then array['পাঞ্জাবি','পাঞ্জাবী','panjabi','punjabi','kurta']
    when term = any(array['bracelet','bracelets','braclet','braclets','bracelate','bracelat','bracellet','braslet','breslet','ব্রেসলেট','বালা','হাতের বালা','চুড়ি','চুড়ি'])
      then array['bracelet','bracelets','braclet','braclets','ব্রেসলেট','বালা','হাতের বালা','চুড়ি','চুড়ি','bangle','bangles','wristband']
    when term = any(array['abaya','আবায়া','আবায়া','বোরকা','বোরখা','বুরকা','burqa','borka','borkha'])
      then array['abaya','আবায়া','আবায়া','বোরকা','বোরখা','বুরকা','burqa','borka','borkha']
    when term = any(array['hijab','হিজাব','হিজাবের'])
      then array['hijab','হিজাব','হিজাবের','headscarf']
    when term = any(array['shoe','shoes','জুতা','জুতো','footwear','sneaker','sneakers','স্যান্ডেল'])
      then array['shoe','shoes','জুতা','জুতো','footwear','sneaker','sneakers','স্যান্ডেল','sandal','sandals']
    when term = any(array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ'])
      then array['bag','bags','ব্যাগ','ব্যাকপ্যাক','backpack','handbag','হ্যান্ডব্যাগ','purse','wallet']
    when term = any(array['perfume','perfumes','পারফিউম','সুগন্ধি','attar','আতর'])
      then array['perfume','perfumes','পারফিউম','সুগন্ধি','attar','আতর','fragrance']
    when term = any(array['headphone','headphones','earphone','earphones','earbuds','হেডফোন','ইয়ারফোন','ইয়ারফোন'])
      then array['headphone','headphones','earphone','earphones','earbuds','হেডফোন','ইয়ারফোন','ইয়ারফোন']
    when term = any(array['mobile','phone','smartphone','মোবাইল','ফোন','স্মার্টফোন'])
      then array['mobile','phone','smartphone','মোবাইল','ফোন','স্মার্টফোন','handset']
    when term = any(array['charger','চার্জার','adapter','অ্যাডাপ্টার'])
      then array['charger','চার্জার','adapter','অ্যাডাপ্টার','charging adapter']
    when term = any(array['speaker','speakers','স্পিকার','মাইক','microphone'])
      then array['speaker','speakers','স্পিকার','মাইক','microphone','sound box']
    when term = any(array['jewelry','jewellery','জুয়েলারি','জুয়েলারি','গয়না','গয়না','গহনা'])
      then array['jewelry','jewellery','জুয়েলারি','জুয়েলারি','গয়না','গয়না','গহনা','ornament']
    else array[term]
  end
  from q;
$function$;
