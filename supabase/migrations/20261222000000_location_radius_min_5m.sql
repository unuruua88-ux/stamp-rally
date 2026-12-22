-- Allow a stamp radius down to 5 m (the client asked for 5 m).
-- collect_stamp still adds the phone's reported GPS error (up to 100 m), so this stays usable indoors.
alter table public.rally_config drop constraint rally_config_location_radius_m_check;
alter table public.rally_config
  add constraint rally_config_location_radius_m_check check (location_radius_m between 5 and 5000);
