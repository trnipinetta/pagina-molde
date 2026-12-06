ALTER TABLE appointments
  ADD COLUMN modality ENUM('in_person', 'virtual') NOT NULL DEFAULT 'in_person'
  AFTER service_id;
