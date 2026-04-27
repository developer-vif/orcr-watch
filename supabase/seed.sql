insert into public.dealerships (name, slug, website_url)
values
  ('Toyota Manila Bay', 'toyota-manila-bay', 'https://toyotamanilabay.com.ph'),
  ('Honda Cars Quezon City', 'honda-cars-quezon-city', 'https://www.hondaphil.com'),
  ('Yamaha RevZone', 'yamaha-revzone', 'https://www.yamaha-motor.com.ph')
on conflict (slug) do nothing;

insert into public.dealership_branches (dealership_id, name, city, province, address)
select id, 'Main showroom', 'Pasay', 'Metro Manila', 'Roxas Boulevard, Pasay City'
from public.dealerships where slug = 'toyota-manila-bay'
on conflict do nothing;

insert into public.dealership_branches (dealership_id, name, city, province, address)
select id, 'Quezon Avenue branch', 'Quezon City', 'Metro Manila', 'Quezon Avenue, Quezon City'
from public.dealerships where slug = 'honda-cars-quezon-city'
on conflict do nothing;

insert into public.dealership_branches (dealership_id, name, city, province, address)
select id, 'Metro Manila branch', 'Mandaluyong', 'Metro Manila', 'Shaw Boulevard, Mandaluyong City'
from public.dealerships where slug = 'yamaha-revzone'
on conflict do nothing;
