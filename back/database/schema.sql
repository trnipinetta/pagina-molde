CREATE TABLE customers (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(100) NOT NULL,
  phone VARCHAR(30) NOT NULL,
  email VARCHAR(254),
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE services (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  name VARCHAR(120) NOT NULL,
  description TEXT,
  duration_minutes INT UNSIGNED NOT NULL,
  price DECIMAL(12, 2),
  active TINYINT(1) NOT NULL DEFAULT 1,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_services_duration CHECK (duration_minutes > 0),
  CONSTRAINT chk_services_price CHECK (price IS NULL OR price >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE appointment_series (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  recurrence_interval_days SMALLINT UNSIGNED NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  CONSTRAINT chk_appointment_series_interval
    CHECK (recurrence_interval_days IN (7, 15))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE appointments (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  customer_id BIGINT UNSIGNED NOT NULL,
  service_id BIGINT UNSIGNED NOT NULL,
  series_id BIGINT UNSIGNED,
  modality ENUM('in_person', 'virtual') NOT NULL DEFAULT 'in_person',
  starts_at DATETIME(3) NOT NULL COMMENT 'Guardar en UTC; convertir a la zona horaria del negocio al mostrar.',
  ends_at DATETIME(3) NOT NULL,
  status ENUM('pending', 'confirmed', 'cancelled', 'completed', 'no_show')
    NOT NULL DEFAULT 'pending',
  active_start_at DATETIME(3)
    GENERATED ALWAYS AS (
      CASE
        WHEN status IN ('pending', 'confirmed') THEN starts_at
        ELSE NULL
      END
    ) STORED,
  notes TEXT,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
    ON UPDATE CURRENT_TIMESTAMP(3),
  PRIMARY KEY (id),
  UNIQUE KEY uq_appointments_active_start (active_start_at),
  KEY idx_appointments_customer_id (customer_id),
  KEY idx_appointments_service_id (service_id),
  KEY idx_appointments_series_id (series_id),
  KEY idx_appointments_starts_at (starts_at),
  KEY idx_appointments_status_starts_at (status, starts_at),
  CONSTRAINT chk_appointments_end_after_start CHECK (ends_at > starts_at),
  CONSTRAINT fk_appointments_customer
    FOREIGN KEY (customer_id) REFERENCES customers(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_appointments_service
    FOREIGN KEY (service_id) REFERENCES services(id)
    ON UPDATE CASCADE ON DELETE RESTRICT,
  CONSTRAINT fk_appointments_series
    FOREIGN KEY (series_id) REFERENCES appointment_series(id)
    ON UPDATE CASCADE ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_hours (
  weekday TINYINT UNSIGNED NOT NULL COMMENT 'ISO weekday: 1 = Monday, 7 = Sunday.',
  opens_at TIME NOT NULL,
  closes_at TIME NOT NULL,
  PRIMARY KEY (weekday, opens_at),
  CONSTRAINT chk_business_hours_weekday CHECK (weekday BETWEEN 1 AND 7),
  CONSTRAINT chk_business_hours_range CHECK (closes_at > opens_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE business_closures (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  starts_at DATETIME(3) NOT NULL,
  ends_at DATETIME(3) NOT NULL,
  reason VARCHAR(200),
  PRIMARY KEY (id),
  KEY idx_business_closures_range (starts_at, ends_at),
  CONSTRAINT chk_business_closures_range CHECK (ends_at > starts_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

CREATE TABLE admin_sessions (
  token_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at DATETIME(3) NOT NULL,
  created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
  PRIMARY KEY (token_hash),
  KEY idx_admin_sessions_expires_at (expires_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO services (name, description, duration_minutes)
VALUES ('Consulta inicial', 'Primera reunión para conocer tu proyecto.', 60);

INSERT INTO business_hours (weekday, opens_at, closes_at)
VALUES
  (1, '09:00', '12:00'),
  (1, '14:00', '17:00'),
  (2, '09:00', '12:00'),
  (2, '14:00', '17:00'),
  (3, '09:00', '12:00'),
  (3, '14:00', '17:00'),
  (4, '09:00', '12:00'),
  (4, '14:00', '17:00'),
  (5, '09:00', '12:00'),
  (5, '14:00', '17:00');
