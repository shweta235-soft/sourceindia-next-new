# BULK208 — Keywords + Sellers (12 existing route operations)

Static route method exports present: 12/12
GET: 6
Write methods (not executed): 6
Allowed safe GET probes: 6

- GET `/v2/api/keywords/server-side` — export present; behavioral parity unverified
- GET `/v2/api/keywords/sourcing-interest-bar-graph` — export present; behavioral parity unverified
- POST `/v2/api/sellers/` — export present; behavioral parity unverified
- GET `/v2/api/sellers/` — export present; behavioral parity unverified
- GET `/v2/api/sellers/:id` — export present; behavioral parity unverified
- PUT `/v2/api/sellers/:id` — export present; behavioral parity unverified
- DELETE `/v2/api/sellers/:id` — export present; behavioral parity unverified
- PATCH `/v2/api/sellers/:id/account_status` — export present; behavioral parity unverified
- PATCH `/v2/api/sellers/:id/delete_status` — export present; behavioral parity unverified
- GET `/v2/api/sellers/chart` — export present; behavioral parity unverified
- GET `/v2/api/sellers/get-email-template` — export present; behavioral parity unverified
- POST `/v2/api/sellers/messages` — export present; behavioral parity unverified

No POST/PUT/PATCH/DELETE HTTP calls, DB migrations, file uploads or mail operations were performed.
The audit flags are source-review candidates, not proof of broken APIs or full parity.

NEXT BULK209 (12 operations)
- GET `/v2/api/sellers/seller-categories`
- GET `/v2/api/sellers/seller-message/:user_id`
- GET `/v2/api/sellers/seller-subcategories`
- GET `/v2/api/sellers/seller-subcategories-by-user`
- POST `/v2/api/sellers/send-mail`
- GET `/v2/api/sellers/trends`
- GET `/v2/api/location/cities`
- GET `/v2/api/location/cities/:state_id`
- GET `/v2/api/location/countries`
- GET `/v2/api/location/pincode/:pin`
- GET `/v2/api/location/states`
- GET `/v2/api/location/states/:country_id`
