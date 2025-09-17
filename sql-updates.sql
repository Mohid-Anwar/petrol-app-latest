-- DPL Fuel Calculator - Schema Updates
-- Run these in your Supabase SQL Editor

-- 1. Enhanced users table for location features
ALTER TABLE users ADD COLUMN IF NOT EXISTS location_verified BOOLEAN DEFAULT FALSE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS default_location_preference BOOLEAN DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS phone VARCHAR(20);
ALTER TABLE users ADD COLUMN IF NOT EXISTS timezone VARCHAR(50) DEFAULT 'Asia/Karachi';
ALTER TABLE users ADD COLUMN IF NOT EXISTS last_location_update TIMESTAMP;

-- 2. Enhanced routes table for session-based routing
ALTER TABLE routes ADD COLUMN IF NOT EXISTS route_type VARCHAR(20) DEFAULT 'driving';
ALTER TABLE routes ADD COLUMN IF NOT EXISTS traffic_enabled BOOLEAN DEFAULT TRUE;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS created_by_session BOOLEAN DEFAULT FALSE;
ALTER TABLE routes ADD COLUMN IF NOT EXISTS session_id UUID;

-- 3. Enhanced calculations table for detailed tracking
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS working_days_breakdown JSONB;
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS route_id UUID REFERENCES routes(id);
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS calculation_method VARCHAR(50) DEFAULT 'automatic';
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS fuel_price_snapshot JSONB;
-- Add missing timestamp columns for proper record keeping
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();
ALTER TABLE monthly_calculations ADD COLUMN IF NOT EXISTS updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW();

-- 4. Location sessions table (for per-transaction location overrides)
CREATE TABLE IF NOT EXISTS location_sessions (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  session_lat DECIMAL(10, 8) NOT NULL,
  session_lng DECIMAL(11, 8) NOT NULL,
  session_address TEXT,
  address_components JSONB,
  expires_at TIMESTAMP DEFAULT (NOW() + INTERVAL '24 hours'),
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 5. Enhanced fuel price tracking
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS price_change DECIMAL(6, 2);
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS percentage_change DECIMAL(5, 2);
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS effective_date DATE DEFAULT CURRENT_DATE;
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS notification_sent BOOLEAN DEFAULT FALSE;
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS price_source VARCHAR(100) DEFAULT 'Manual';
ALTER TABLE petrol_prices ADD COLUMN IF NOT EXISTS verified BOOLEAN DEFAULT FALSE;

-- 6. Enhanced holidays table for better management
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS description TEXT;
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS color VARCHAR(7) DEFAULT '#ef4444';
ALTER TABLE holidays ADD COLUMN IF NOT EXISTS category VARCHAR(50) DEFAULT 'public';

-- 7. Enhanced user leaves for calendar integration
ALTER TABLE user_leaves ADD COLUMN IF NOT EXISTS leave_reason TEXT;
ALTER TABLE user_leaves ADD COLUMN IF NOT EXISTS is_half_day BOOLEAN DEFAULT FALSE;
ALTER TABLE user_leaves ADD COLUMN IF NOT EXISTS color VARCHAR(7) DEFAULT '#f97316';
ALTER TABLE user_leaves ADD COLUMN IF NOT EXISTS recurring_pattern JSONB;

-- 8. Working days calculation cache
CREATE TABLE IF NOT EXISTS working_days_cache (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  month INTEGER NOT NULL,
  year INTEGER NOT NULL,
  region VARCHAR(100) DEFAULT 'Pakistan',
  total_days INTEGER NOT NULL,
  working_days INTEGER NOT NULL,
  weekends INTEGER NOT NULL,
  public_holidays INTEGER NOT NULL,
  weekend_pattern JSONB DEFAULT '[0,6]'::jsonb, -- Sunday=0, Saturday=6
  holiday_list JSONB,
  created_at TIMESTAMP DEFAULT NOW(),
  UNIQUE(month, year, region)
);

-- 9. API usage tracking for OpenRouteService
ALTER TABLE api_usage_log ADD COLUMN IF NOT EXISTS response_time_ms INTEGER;
ALTER TABLE api_usage_log ADD COLUMN IF NOT EXISTS status_code INTEGER;
ALTER TABLE api_usage_log ADD COLUMN IF NOT EXISTS error_message TEXT;
ALTER TABLE api_usage_log ADD COLUMN IF NOT EXISTS monthly_quota_used INTEGER;

-- 10. User preferences table
CREATE TABLE IF NOT EXISTS user_preferences (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE UNIQUE,
  theme VARCHAR(20) DEFAULT 'light',
  language VARCHAR(10) DEFAULT 'en',
  currency VARCHAR(10) DEFAULT 'PKR',
  distance_unit VARCHAR(10) DEFAULT 'km',
  fuel_unit VARCHAR(10) DEFAULT 'liters',
  notifications_enabled BOOLEAN DEFAULT TRUE,
  email_notifications BOOLEAN DEFAULT TRUE,
  weekend_work_enabled BOOLEAN DEFAULT FALSE,
  default_route_type VARCHAR(20) DEFAULT 'fastest',
  privacy_settings JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMP DEFAULT NOW(),
  updated_at TIMESTAMP DEFAULT NOW()
);

-- 11. Calculation audit trail
CREATE TABLE IF NOT EXISTS calculation_audit (
  id UUID DEFAULT uuid_generate_v4() PRIMARY KEY,
  calculation_id UUID REFERENCES monthly_calculations(id) ON DELETE CASCADE,
  user_id UUID REFERENCES users(id) ON DELETE CASCADE,
  action VARCHAR(50) NOT NULL, -- 'created', 'updated', 'deleted', 'exported'
  old_values JSONB,
  new_values JSONB,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMP DEFAULT NOW()
);

-- 12. Enable RLS on new tables
ALTER TABLE location_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE working_days_cache ENABLE ROW LEVEL SECURITY;
ALTER TABLE user_preferences ENABLE ROW LEVEL SECURITY;
ALTER TABLE calculation_audit ENABLE ROW LEVEL SECURITY;

-- 13. Create policies for new tables (with IF NOT EXISTS handling)
DO $$ 
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS "Users can manage own location sessions" ON location_sessions;
    DROP POLICY IF EXISTS "Anyone can read working days cache" ON working_days_cache;
    DROP POLICY IF EXISTS "Service role can manage working days cache" ON working_days_cache;
    DROP POLICY IF EXISTS "Users can manage own preferences" ON user_preferences;
    DROP POLICY IF EXISTS "Users can view own calculation audit" ON calculation_audit;
    DROP POLICY IF EXISTS "System can insert audit records" ON calculation_audit;
    
    -- Recreate policies
    CREATE POLICY "Users can manage own location sessions" ON location_sessions
      FOR ALL USING (auth.uid() = user_id);

    CREATE POLICY "Anyone can read working days cache" ON working_days_cache
      FOR SELECT USING (true);

    CREATE POLICY "Service role can manage working days cache" ON working_days_cache
      FOR ALL USING (auth.jwt() ->> 'role' = 'service_role');

    CREATE POLICY "Users can manage own preferences" ON user_preferences
      FOR ALL USING (auth.uid() = user_id);

    CREATE POLICY "Users can view own calculation audit" ON calculation_audit
      FOR SELECT USING (auth.uid() = user_id);

    CREATE POLICY "System can insert audit records" ON calculation_audit
      FOR INSERT WITH CHECK (true);
END $$;

-- 14. Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_location_sessions_user_active 
  ON location_sessions(user_id, is_active, expires_at);

CREATE INDEX IF NOT EXISTS idx_working_days_cache_month_year 
  ON working_days_cache(month, year, region);

CREATE INDEX IF NOT EXISTS idx_petrol_prices_effective_date 
  ON petrol_prices(effective_date DESC, is_current);

CREATE INDEX IF NOT EXISTS idx_calculation_audit_user_date 
  ON calculation_audit(user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_routes_user_session 
  ON routes(user_id, created_by_session, created_at DESC);

-- 15. Update current fuel price with enhanced data
UPDATE petrol_prices 
SET 
  effective_date = CURRENT_DATE,
  price_source = 'Government of Pakistan',
  verified = true,
  price_change = 0,
  percentage_change = 0
WHERE is_current = true;

-- 16. Insert sample working days data for 2025
INSERT INTO working_days_cache (month, year, total_days, working_days, weekends, public_holidays, holiday_list)
VALUES
  (1, 2025, 31, 22, 8, 1, '[{"date": "2025-01-01", "name": "New Year Day"}]'::jsonb),
  (2, 2025, 28, 19, 8, 1, '[{"date": "2025-02-05", "name": "Kashmir Solidarity Day"}]'::jsonb),
  (3, 2025, 31, 21, 9, 1, '[{"date": "2025-03-23", "name": "Pakistan Day"}]'::jsonb),
  (4, 2025, 30, 19, 8, 3, '[{"date": "2025-03-31", "name": "Eid ul Fitr Day 1"}, {"date": "2025-04-01", "name": "Eid ul Fitr Day 2"}, {"date": "2025-04-02", "name": "Eid ul Fitr Day 3"}]'::jsonb),
  (5, 2025, 31, 21, 9, 1, '[{"date": "2025-05-01", "name": "Labour Day"}]'::jsonb),
  (6, 2025, 30, 18, 9, 3, '[{"date": "2025-06-07", "name": "Eid ul Adha Day 1"}, {"date": "2025-06-08", "name": "Eid ul Adha Day 2"}, {"date": "2025-06-09", "name": "Eid ul Adha Day 3"}]'::jsonb),
  (7, 2025, 31, 23, 8, 0, '[]'::jsonb),
  (8, 2025, 31, 22, 8, 1, '[{"date": "2025-08-14", "name": "Independence Day"}]'::jsonb),
  (9, 2025, 30, 22, 8, 0, '[]'::jsonb),
  (10, 2025, 31, 23, 8, 0, '[]'::jsonb),
  (11, 2025, 30, 21, 8, 1, '[{"date": "2025-11-09", "name": "Iqbal Day"}]'::jsonb),
  (12, 2025, 31, 22, 8, 1, '[{"date": "2025-12-25", "name": "Quaid-e-Azam Birthday"}]'::jsonb)
ON CONFLICT (month, year, region) DO NOTHING;

-- 17. Create helper functions
CREATE OR REPLACE FUNCTION get_working_days(
  p_month INTEGER,
  p_year INTEGER,
  p_region VARCHAR DEFAULT 'Pakistan'
)
RETURNS JSON AS $$
DECLARE
  result JSON;
BEGIN
  SELECT row_to_json(wd) INTO result
  FROM working_days_cache wd
  WHERE month = p_month AND year = p_year AND region = p_region;
  
  RETURN COALESCE(result, '{"error": "Working days not found"}'::json);
END;
$$ LANGUAGE plpgsql;

-- 18. Function to cleanup expired location sessions
CREATE OR REPLACE FUNCTION cleanup_expired_sessions()
RETURNS INTEGER AS $$
DECLARE
  deleted_count INTEGER;
BEGIN
  DELETE FROM location_sessions 
  WHERE expires_at < NOW() OR is_active = false;
  
  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  RETURN deleted_count;
END;
$$ LANGUAGE plpgsql;

-- 19. Function to calculate fuel allowance
CREATE OR REPLACE FUNCTION calculate_fuel_allowance(
  p_user_id UUID,
  p_month INTEGER,
  p_year INTEGER,
  p_wfo_days INTEGER,
  p_route_distance DECIMAL
)
RETURNS JSON AS $$
DECLARE
  current_fuel_price DECIMAL;
  daily_distance DECIMAL;
  monthly_distance DECIMAL;
  fuel_required DECIMAL;
  fuel_cost DECIMAL;
  allowance_amount DECIMAL;
  result JSON;
BEGIN
  -- Get current fuel price
  SELECT price_per_liter INTO current_fuel_price
  FROM petrol_prices
  WHERE is_current = true
  LIMIT 1;
  
  -- Calculate distances and costs
  daily_distance := p_route_distance * 2; -- Round trip
  monthly_distance := daily_distance * p_wfo_days;
  fuel_required := monthly_distance / 20; -- CD-70 efficiency
  fuel_cost := fuel_required * current_fuel_price;
  allowance_amount := fuel_cost * 0.30; -- 30% company contribution
  
  -- Build result
  SELECT json_build_object(
    'daily_distance_km', daily_distance,
    'monthly_distance_km', monthly_distance,
    'fuel_required_liters', fuel_required,
    'fuel_cost_pkr', fuel_cost,
    'allowance_amount_pkr', allowance_amount,
    'company_contribution_percent', 30,
    'fuel_price_used', current_fuel_price,
    'calculation_date', NOW()
  ) INTO result;
  
  RETURN result;
END;
$$ LANGUAGE plpgsql;

-- 20. Trigger to update user preferences timestamp
CREATE OR REPLACE FUNCTION update_preferences_timestamp()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trigger_update_preferences_timestamp
  BEFORE UPDATE ON user_preferences
  FOR EACH ROW
  EXECUTE FUNCTION update_preferences_timestamp();

-- 21. Comments for documentation
COMMENT ON TABLE location_sessions IS 'Temporary location overrides for specific calculations';
COMMENT ON TABLE working_days_cache IS 'Pre-calculated working days for each month to improve performance';
COMMENT ON TABLE user_preferences IS 'User customization settings and preferences';
COMMENT ON TABLE calculation_audit IS 'Audit trail for all calculation changes';

COMMENT ON FUNCTION get_working_days IS 'Returns working days data for a specific month/year';
COMMENT ON FUNCTION cleanup_expired_sessions IS 'Removes expired location sessions';
COMMENT ON FUNCTION calculate_fuel_allowance IS 'Core fuel allowance calculation logic';

-- 22. Saved Addresses Table for User Location Management
CREATE TABLE saved_addresses (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE NOT NULL,
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude DOUBLE PRECISION NOT NULL,
  longitude DOUBLE PRECISION NOT NULL,
  is_primary BOOLEAN DEFAULT FALSE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT valid_latitude CHECK (latitude >= -90 AND latitude <= 90),
  CONSTRAINT valid_longitude CHECK (longitude >= -180 AND longitude <= 180),
  CONSTRAINT name_not_empty CHECK (LENGTH(TRIM(name)) > 0),
  CONSTRAINT address_not_empty CHECK (LENGTH(TRIM(address)) > 0)
);

-- Indexes for saved_addresses
CREATE INDEX idx_saved_addresses_user_id ON saved_addresses(user_id);
CREATE INDEX idx_saved_addresses_is_primary ON saved_addresses(user_id, is_primary) WHERE is_primary = true;
CREATE INDEX idx_saved_addresses_created_at ON saved_addresses(created_at DESC);

-- RLS for saved_addresses
ALTER TABLE saved_addresses ENABLE ROW LEVEL SECURITY;

-- Users can only access their own saved addresses (with IF NOT EXISTS handling)
DO $$ 
BEGIN
    -- Drop existing policies if they exist
    DROP POLICY IF EXISTS saved_addresses_select_policy ON saved_addresses;
    DROP POLICY IF EXISTS saved_addresses_insert_policy ON saved_addresses;
    DROP POLICY IF EXISTS saved_addresses_update_policy ON saved_addresses;
    DROP POLICY IF EXISTS saved_addresses_delete_policy ON saved_addresses;
    
    -- Recreate policies
    CREATE POLICY saved_addresses_select_policy ON saved_addresses
      FOR SELECT USING (auth.uid() = user_id);

    CREATE POLICY saved_addresses_insert_policy ON saved_addresses
      FOR INSERT WITH CHECK (auth.uid() = user_id);

    CREATE POLICY saved_addresses_update_policy ON saved_addresses
      FOR UPDATE USING (auth.uid() = user_id);

    CREATE POLICY saved_addresses_delete_policy ON saved_addresses
      FOR DELETE USING (auth.uid() = user_id);
END $$;