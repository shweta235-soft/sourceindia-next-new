# BULK209 Sellers + Location: 12 route static review

Exports present: 12/12
GET: 11 | POST (not executed): 1
Approved safe GET probes: 8

- GET `/v2/api/sellers/seller-categories` — export present; behavioral parity unverified
- GET `/v2/api/sellers/seller-message/:user_id` — export present; behavioral parity unverified
- GET `/v2/api/sellers/seller-subcategories` — export present; behavioral parity unverified
- GET `/v2/api/sellers/seller-subcategories-by-user` — export present; behavioral parity unverified
- POST `/v2/api/sellers/send-mail` — export present; behavioral parity unverified
- GET `/v2/api/sellers/trends` — export present; behavioral parity unverified
- GET `/v2/api/location/cities` — export present; behavioral parity unverified
- GET `/v2/api/location/cities/:state_id` — export present; behavioral parity unverified
- GET `/v2/api/location/countries` — export present; behavioral parity unverified
- GET `/v2/api/location/pincode/:pin` — export present; behavioral parity unverified
- GET `/v2/api/location/states` — export present; behavioral parity unverified
- GET `/v2/api/location/states/:country_id` — export present; behavioral parity unverified

No HTTP write, mail, upload, PIN lookup, DB mutation or React modifications performed.

## NEXT BULK210 not found in local audit
