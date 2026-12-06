CREATE TABLE IF NOT EXISTS appointment_series (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  recurrence_interval_days SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_appointment_series_interval
    CHECK (recurrence_interval_days IN (7, 15))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

ALTER TABLE appointments
  ADD COLUMN series_id BIGINT UNSIGNED NULL AFTER service_id,
  ADD KEY idx_appointments_series_id (series_id),
  ADD CONSTRAINT fk_appointments_series
    FOREIGN KEY (series_id) REFERENCES appointment_series(id)
    ON UPDATE CASCADE ON DELETE RESTRICT;
