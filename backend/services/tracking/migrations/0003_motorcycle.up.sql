-- A motorcycle courier. The vehicle CHECK mirrors the domain enum (adds 'motorcycle').
ALTER TABLE couriers DROP CONSTRAINT couriers_vehicle_check,
  ADD CONSTRAINT couriers_vehicle_check CHECK (vehicle IN ('bicycle', 'e_bike', 'scooter', 'motorcycle', 'car', 'on_foot'));
