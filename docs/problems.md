# The problems behind Workroom

These discussions informed the selection. They are qualitative examples. Nobody in these threads has been counted as a user or an endorser.

## Booking overlap checker

Compare two iCal exports for the same property. Spot overlapping nights and plan same-day turnovers.

Checkout is exclusive. A booking from the 4th to the 8th occupies four nights. An arrival on the 8th is a turnover. Matching dates can be a mirrored reservation. This snapshot cannot see new bookings, confirm a double booking or synchronise calendars. Only all-day events are supported.

[Discussion 1 · AirBnBHosts](https://www.reddit.com/r/AirBnBHosts/comments/1kvcbf9) · [Discussion 2 · AirBnB](https://www.reddit.com/r/AirBnB/comments/1lruy7v)

## SRT subtitle sync

Correct a fixed delay or gradual subtitle drift with one or two lines of known timing. Download a new SRT.

Two points give a linear correction, rounded to milliseconds. This cannot recover missing scenes, translate dialogue or fix a jump caused by a cut. A cue that would start before zero stops the export.

[Discussion 1 · youtubedl](https://www.reddit.com/r/youtubedl/comments/1segduw/subtitle_timestamps_drift_out_of_sync_on_long/) · [Discussion 2 · VLC](https://www.reddit.com/r/VLC/comments/1ym3vne/took_me_years_to_realise_my_subtitles_werent_late/)

## Duplicate SKU finder

Check a product CSV for missing SKUs, extra spaces and collisions before importing your catalogue.

The comparison ignores letter case and outside spaces. Related variants and image-only rows may be intentional. Review collisions before editing. When opening a CSV in a spreadsheet, import SKU values as text so leading zeros survive.

[Discussion 1 · dropshipping](https://www.reddit.com/r/dropshipping/comments/1t5ebma/anyone_regularly_fixing_supplier_csvs_before/) · [Discussion 2 · Shopify](https://community.shopify.com/t/como-identificar-y-corregir-sku-duplicados/49148)

## Redirect map checker

Find redirect chains, loops and conflicting targets in a migration spreadsheet before launch.

The check follows exact paths, including case and trailing slashes. It cannot verify HTTP status, page content, pattern rules, parameters or targets outside the supplied map. A blank suggestion means the route is unsafe to flatten.

[Discussion 1 · TechSEO](https://www.reddit.com/r/TechSEO/comments/1i4g45z) · [Discussion 2 · TechSEO](https://www.reddit.com/r/TechSEO/comments/1c1ok0y)

## AI JSON extractor

Pull a single JSON object or array out of an AI reply. Keep long identifiers and reject duplicate keys.

The extractor can mistake a standalone example or a bracketed reference for the intended data. Extra brackets in prose can block a valid result. Check the preview and validate your schema. Syntax cannot prove meaning or truth.

[Discussion 1 · LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/comments/1qz2fra/i_benchmarked_672_return_json_only_calls_strict/) · [Discussion 2 · LocalLLaMA](https://www.reddit.com/r/LocalLLaMA/comments/1tagtpv/i_catalogued_every_way_local_models_break_json/)

## Hotel shift handover

Turn open front desk tasks into a prioritised, printable handover with a team, deadline and next action.

Keep guest names, room numbers, payment information and medical details out of the sheet. This is a handover draft. It cannot notify staff or replace an emergency procedure. Clear it on shared devices.

[Discussion 1 · askhotels](https://www.reddit.com/r/askhotels/comments/1qaq4wl/do_shift_handovers_still_happen/) · [Discussion 2 · askhotels](https://www.reddit.com/r/askhotels/comments/1glxrfc)

## Meeting time finder

Find meeting slots that fit local hours across Dubai, London, New York, Toronto or any supported time zone.

The tool checks every elapsed minute in each slot, with possible starts every 15 minutes in UTC. It uses your browser’s time zone data. Local days can differ. Weekends, holidays and calendar events are not checked.

[Discussion 1 · ExperiencedDevs](https://www.reddit.com/r/ExperiencedDevs/comments/1jaijcq) · [Discussion 2 · ExperiencedDevs](https://www.reddit.com/r/ExperiencedDevs/comments/wg91y8)

## Print size & PPI

Check whether an image has enough pixels for your print size, including bleed and cropping.

The result assumes a centre crop that fills the sheet without stretching. Effective PPI is the lower of the two pixel-to-inch ratios. A higher resolution tag cannot add missing detail. Confirm colour, margins and sharpness on a proof.

[Discussion 1 · graphic_design](https://www.reddit.com/r/graphic_design/comments/1idoesg/dpi_ppi_and_megabytes_for_printing/) · [Discussion 2 · graphic_design](https://www.reddit.com/r/graphic_design/comments/1i8xqd9)

## Bulk UTM builder

Create a consistent set of campaign URLs for email, social posts and partner links in one go.

All existing utm_ parameters are replaced. Other parameters may be re-encoded. Avoid signed URLs, internal navigation and personal information. Verify that the naming convention matches your reports before sharing.

[Discussion 1 · GoogleAnalytics](https://www.reddit.com/r/GoogleAnalytics/comments/1va6k30/how_are_you_enforcing_consistent_utm_naming_or/) · [Discussion 2 · GoogleAnalytics](https://www.reddit.com/r/GoogleAnalytics/comments/1sjp3xg/how_do_you_deal_with_inconsistent_utm_naming_in/)

## Change request writer

Price extra revision requests and draft a clear note for your client to approve before work starts.

One currency and rate per request. Fees are calculated before tax. Review your existing agreement and obtain approval separately. No message is sent from this page.

[Discussion 1 · freelanceWriters](https://www.reddit.com/r/freelanceWriters/comments/1qps17l/how_do_you_handle_clients_asking_for_just_one/) · [Discussion 2 · freelancing](https://www.reddit.com/r/freelancing/comments/1ymevjw/whats_your_cleanest_way_of_enforcing_revision/)
