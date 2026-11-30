-- 086 added ship_fuel(text, integer, integer default 0) without dropping
-- ship_fuel(text, integer). A two-argument call with a smallint drive level
-- then matches both, so fleet launches raise "function private.ship_fuel(text, smallint) is not unique".

drop function if exists private.ship_fuel(text, integer);
drop function if exists private.ship_speed(text, integer, integer);
