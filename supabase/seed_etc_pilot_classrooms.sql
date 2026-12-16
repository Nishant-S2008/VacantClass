-- ==============================================================================
-- VACANTCLASS E&TC FIRST YEAR PILOT CLASSROOM MASTER SEED
-- Source: ETC_Timetable_Div_D_E_F.pdf (27 unique classroom codes)
-- Capacity: 60 seats confirmed. Building, floor, room_type, facilities remain NULL.
-- ==============================================================================

INSERT INTO public.classrooms
  (room_number, building_id, floor, capacity, room_type, facilities, is_active, verification_status, source_document)
VALUES
  ('6009L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6118L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6208L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6210L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6310CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6401CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6402CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6405CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6406CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6407L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6408L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6409CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6416CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6418L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6501CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6502CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6503T', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6504L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6505L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6506L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6507L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6508L', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6509CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6510CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('6515CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('9301CR', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf'),
  ('NEW-CC3', NULL, NULL, 60, NULL, '{}', true, 'PENDING_VERIFICATION', 'ETC_Timetable_Div_D_E_F.pdf')
ON CONFLICT (room_number) DO UPDATE SET capacity = COALESCE(public.classrooms.capacity, EXCLUDED.capacity);
