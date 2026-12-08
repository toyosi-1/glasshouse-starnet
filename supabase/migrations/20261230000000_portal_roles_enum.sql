-- External / oversight roles for the lease-management and portal scope.
-- Enum values must be added in their own migration: Postgres cannot use a new
-- enum value inside the same transaction that creates it.
alter type public.user_role add value if not exists 'tenant';
alter type public.user_role add value if not exists 'landlord';
alter type public.user_role add value if not exists 'legal';
alter type public.user_role add value if not exists 'md';
