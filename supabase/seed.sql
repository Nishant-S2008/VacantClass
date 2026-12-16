-- ==============================================================================
-- VACANTCLASS SEED SCRIPT (DEVELOPMENT & DEMONSTRATION DATA)
-- Safe, idempotent seed data
-- ==============================================================================

-- 1. Insert Buildings
INSERT INTO public.buildings (id, name, description) VALUES
  ('b0000000-0000-0000-0000-000000000001', 'Engineering Block', 'Main computing, electrical and mechanical engineering academic block'),
  ('b0000000-0000-0000-0000-000000000002', 'Science Complex', 'Physics, chemistry, biotechnology labs and tiered seminar halls'),
  ('b0000000-0000-0000-0000-000000000003', 'Management Block', 'Business school, case-study rooms and corporate seminar rooms')
ON CONFLICT (name) DO UPDATE SET description = EXCLUDED.description;

-- 2. Insert Classrooms
INSERT INTO public.classrooms 
  (id, room_number, building_id, floor, wing, bay_number, capacity, room_type, facilities, image_url)
VALUES
  -- Engineering Block Classrooms
  ('c0000000-0000-0000-0000-000000000201', 'A-201', 'b0000000-0000-0000-0000-000000000001', 'Second Floor', 'Wing Alpha', 'BAY 01', 60, 'Standard Classroom', ARRAY['Projector', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1577495508048-b635879837f1?w=600'),
  ('c0000000-0000-0000-0000-000000000202', 'A-202', 'b0000000-0000-0000-0000-000000000001', 'Second Floor', 'Wing Alpha', 'BAY 02', 45, 'Standard Classroom', ARRAY['Projector', 'Smart Board', 'Air Conditioning'], 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=600'),
  ('c0000000-0000-0000-0000-000000000204', 'A-204', 'b0000000-0000-0000-0000-000000000001', 'Second Floor', 'North Wing Corridor', 'BAY 04', 90, 'Seminar Hall', ARRAY['Projector', 'Smart Board', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?w=600'),
  ('c0000000-0000-0000-0000-000000000210', 'A-210', 'b0000000-0000-0000-0000-000000000001', 'Second Floor', 'South Corridor', 'BAY 05', 45, 'Seminar Hall', ARRAY['Smart Board', 'Air Conditioning'], 'https://images.unsplash.com/photo-1497366216548-37526070297c?w=600'),
  ('c0000000-0000-0000-0000-000000000108', 'A-108', 'b0000000-0000-0000-0000-000000000001', 'First Floor', 'Central Atrium', 'BAY 06', 150, 'Auditorium', ARRAY['Projector', 'Smart Board', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1517457373958-b7bdd4587205?w=600'),
  ('c0000000-0000-0000-0000-000000000305', 'A-305', 'b0000000-0000-0000-0000-000000000001', 'Third Floor', 'Executive Wing', 'BAY 07', 120, 'Auditorium', ARRAY['Projector', 'Smart Board', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1544531586-fde5298cdd40?w=600'),
  ('c0000000-0000-0000-0000-000000000101', 'A-101', 'b0000000-0000-0000-0000-000000000001', 'Ground Floor', 'East Wing', 'BAY 08', 40, 'Computer Lab', ARRAY['Projector', 'Air Conditioning', 'Smart Board'], 'https://images.unsplash.com/photo-1562774053-701939374585?w=600'),
  ('c0000000-0000-0000-0000-000000000102', 'A-102', 'b0000000-0000-0000-0000-000000000001', 'Ground Floor', 'East Wing', 'BAY 09', 35, 'Computer Lab', ARRAY['Projector', 'Air Conditioning'], 'https://images.unsplash.com/photo-1581092160607-ee22621dd758?w=600'),

  -- Science Complex Classrooms
  ('c0000000-0000-0000-0000-000000000312', 'S-312', 'b0000000-0000-0000-0000-000000000002', 'Third Floor', 'Bio Wing', 'BAY 10', 65, 'Computer Lab', ARRAY['Smart Board', 'Air Conditioning', 'Projector'], 'https://images.unsplash.com/photo-1516321318423-f06f85e504b3?w=600'),
  ('c0000000-0000-0000-0000-000000000314', 'S-314', 'b0000000-0000-0000-0000-000000000002', 'Third Floor', 'Physics Wing', 'BAY 11', 80, 'Standard Classroom', ARRAY['Projector', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1588072432836-e10032774350?w=600'),
  ('c0000000-0000-0000-0000-000000000105', 'S-105', 'b0000000-0000-0000-0000-000000000002', 'First Floor', 'North Hub', 'BAY 12', 40, 'Tutorial Room', ARRAY['Air Conditioning', 'Smart Board'], 'https://images.unsplash.com/photo-1498243691581-b145c3f54a5a?w=600'),
  ('c0000000-0000-0000-0000-000000000205', 'S-201', 'b0000000-0000-0000-0000-000000000002', 'Second Floor', 'Chemistry Wing', 'BAY 13', 70, 'Standard Classroom', ARRAY['Projector', 'Air Conditioning'], 'https://images.unsplash.com/photo-1564981797816-1043664bf78d?w=600'),
  ('c0000000-0000-0000-0000-000000000206', 'S-205', 'b0000000-0000-0000-0000-000000000002', 'Second Floor', 'South Hub', 'BAY 14', 35, 'Tutorial Room', ARRAY['Smart Board'], 'https://images.unsplash.com/photo-1509062522246-3755977927d7?w=600'),
  ('c0000000-0000-0000-0000-000000000004', 'S-001', 'b0000000-0000-0000-0000-000000000002', 'Ground Floor', 'Grand Foyer', 'BAY 15', 180, 'Auditorium', ARRAY['Projector', 'Smart Board', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1475721027785-f74eccf877e2?w=600'),

  -- Management Block Classrooms
  ('c0000000-0000-0000-0000-000000000401', 'M-101', 'b0000000-0000-0000-0000-000000000003', 'First Floor', 'Corporate Wing', 'BAY 16', 55, 'Seminar Hall', ARRAY['Projector', 'Smart Board', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1431540015161-0bf868a2d407?w=600'),
  ('c0000000-0000-0000-0000-000000000402', 'M-201', 'b0000000-0000-0000-0000-000000000003', 'Second Floor', 'FinTech Hub', 'BAY 17', 50, 'Computer Lab', ARRAY['Projector', 'Smart Board', 'Air Conditioning'], 'https://images.unsplash.com/photo-1531482615713-2afd69097998?w=600'),
  ('c0000000-0000-0000-0000-000000000403', 'M-202', 'b0000000-0000-0000-0000-000000000003', 'Second Floor', 'East Wing', 'BAY 18', 30, 'Tutorial Room', ARRAY['Smart Board', 'Air Conditioning'], 'https://images.unsplash.com/photo-1522071820081-009f0129c71c?w=600'),
  ('c0000000-0000-0000-0000-000000000404', 'M-301', 'b0000000-0000-0000-0000-000000000003', 'Third Floor', 'North Hub', 'BAY 19', 100, 'Standard Classroom', ARRAY['Projector', 'Air Conditioning', 'Audio/PA System'], 'https://images.unsplash.com/photo-1511578314322-379afb476865?w=600')
ON CONFLICT (room_number) DO UPDATE SET 
  capacity = EXCLUDED.capacity,
  facilities = EXCLUDED.facilities;
