-- Motorcycle couriers become scooters before the CHECK goes back to the old list.
UPDATE couriers SET vehicle = 'scooter' WHERE vehicle = 'motorcycle';
ALTER TABLE couriers DROP CONSTRAINT couriers_vehicle_check,
  ADD CONSTRAINT couriers_vehicle_check CHECK (vehicle IN ('bicycle', 'e_bike', 'scooter', 'car', 'on_foot'));
