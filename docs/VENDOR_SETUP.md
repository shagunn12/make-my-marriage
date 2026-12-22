# Vendor search setup

The Vendors workspace uses Google Places API (New) Text Search. To keep the first version free of billing setup, use a Google Maps Demo Key and save it only in the server environment:

```dotenv
GOOGLE_MAPS_API_KEY=your_maps_demo_key
```

For local development, put this variable in `.env.local` and restart `npm run dev`. Never add the value to source control or a `NEXT_PUBLIC_*` variable. For Vercel, add the same variable in the project's Environment Variables settings and redeploy.

Google currently documents a no-cost limit of 100 requests per day per supported API for Demo Keys. The key is for prototyping, not production. It does not provide photos or reviews. Search results are fetched on demand around the editable search area, which starts with the venue saved in Wedding settings. Server-side MongoDB counters limit upstream calls to 8 per account per hour, 30 per wedding per day, and 80 across the app per day, leaving a buffer below the Demo Key allowance. This works across Vercel instances rather than relying on per-process memory. Results are not cached or saved: Google Places policy restricts caching its content, with place IDs exempt. Each result links back to Google Maps and may include a business website or phone number when Google returns one.

See Google's [Maps Demo Key guide](https://developers.google.com/maps/demo-key), [Text Search guide](https://developers.google.com/maps/documentation/places/web-service/text-search), and [Places attribution and policy requirements](https://developers.google.com/maps/documentation/places/web-service/policies) for current quotas, supported fields, attribution, and data-use rules.
