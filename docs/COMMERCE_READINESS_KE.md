# Kenya commerce preflight

**Status:** Design guardrails for subscription work in stages 11–13, not a billing implementation, a promise of checkout availability, or a reason to change the Stage 5 work. Keep the pilot payment-free: no paywall, payment details, charging, subscription checkout, or mobile link to pay elsewhere. Where needed, enable pilot access manually. No pricing, processor, or commercial terms are approved here.

## One product, separate access rules

- **Personal:** Any future Personal upgrade belongs to an individual account. Plan StoreKit and Google Play Billing for optional paid digital features in the native apps. Keep the pilot baseline useful without a purchase.
- **Business and Commercial:** Any future plan belongs to a specific organization, not to the employee or to every workspace they can open. The server must check both the organization's entitlement and the current actor's membership and role for that action. Changing an organization plan never enrolls a user's Personal profile in a paid plan.
- **Future direct fleet billing:** Evaluate organization invoicing and optional M-Pesa for the web/admin channel only. That does not authorize activating externally paid fleet features inside the unified mobile app. Keep paid organization features web-only unless the precise Apple and Google review treatment is confirmed for the actual mixed app and its storefronts. No payment links or indirect calls to buy elsewhere in the pilot, including through an embedded browser.

The [Apple review rules, section 3.1.3](https://developer.apple.com/app-store/review/guidelines/#business) treat cross-platform purchases, organization-only direct sales and qualifying free companions differently. GoWay includes consumer access, so do not assume the organization-only rule applies to the app. [Google Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) covers digital functionality; the [payments FAQ](https://support.google.com/googleplay/android-developer/answer/10281818?hl=en) describes consumption-only at the app level. Do not rely on that label for a version that also sells Personal features. Before any paid mobile release, recheck the policy for the exact screens, product types, storefronts and mobile capabilities, and document the resulting review decision. Fallback: free Personal and pilot mobile experiences, with any paid organization features web-only.

## Payment methods in Kenya

Checked 2026-12-21 and reconfirmed 2026-12-24. [Google Play’s Kenya page](https://support.google.com/googleplay/answer/2651410?co=GENIE.CountryCode%3DKE&hl=en) lists eligible cards and Airtel Money; [Apple’s Kenya list](https://support.apple.com/en-us/111741) lists most credit and debit cards. Neither currently lists M-Pesa. These are published storefront methods, not a transaction test, and no specific card or wallet is guaranteed for a particular subscription. Do not advertise M-Pesa as a store payment option. Before committing paid rollout assumptions, check the actual Kenya storefront payment picker with approved test access, without confirming a real charge, and document the experience for someone who has only M-Pesa.

## Learn first, explicitly choose payment later

The [GoWay-issued trial foundation](PILOT_TRIAL.md) is a synthetic no-charge grant, not a store trial. No automatic conversion, price, payment credential or renewal is involved. This foundation is intentionally not connected to checkout, public accounts or paid action authorization.

Reviewed 24 December 2026:

- Apple [subscription pricing reference](https://developer.apple.com/help/app-store-connect/reference/pricing-and-availability/in-app-purchase-and-subscriptions-pricing-and-availability) distinguishes a one-month trial from a fixed 30-day period. [Subscription offer codes](https://developer.apple.com/help/app-store-connect/manage-subscriptions/set-up-subscription-offer-codes) permit disabling auto-renewal on free offers; that is a possible invited sandbox cohort with an underlying subscription, not established general cardless access. The actual provider expiry, not local month math, governs a store subscription.
- Google's [base plan and offer setup](https://support.google.com/googleplay/android-developer/answer/140504?hl=en) ties free trials to auto-renewing/installment plans; prepaid plans require manual extension and do not accept these offers. Do not assume a standard Play trial is no-renewal. The exact [Play payments policy](https://support.google.com/googleplay/android-developer/answer/9858738?hl=en) and [alternative billing market eligibility](https://support.google.com/googleplay/answer/11174377) must be rechecked; Kenya is not on that published eligible list. No off-store consumer payment workaround is approved.
- Safaricom [Daraja C2B](https://developer.safaricom.co.ke/apis/CustomerToBusiness) notifies a merchant of customer-initiated payments to a Paybill/Till; it does not establish automatic renewal. [M-Pesa Express](https://developer.safaricom.co.ke/apis/MpesaExpressSimulate) is a separate transaction path, not a Play/App Store purchase entitlement. No credentials or live payments.
- [PayPal's Subscriptions API](https://developer.paypal.com/subscriptions/about) supports recurring products and trial periods. Its [country reference](https://developer.paypal.com/api/codes/country-region/) lists Kenya for REST account payments; merchant-specific subscriptions, settlement, currencies and actual checkout eligibility still need approval and verification. Do not equate recurrence with no-charge learning access.
- The requested "Global Pays" provider remains ambiguous. Do not confuse a virtual Visa/payment instrument such as Safaricom GlobalPay with an approved merchant gateway, or assume similarly named international processors settle to Kenyan businesses. Require the owner's identification of the merchant, actual terms and compatible settlement before any integration.

Keep optional direct eligible organization invoicing/web features separate from consumer native digital features and verify the exact mixed-app/storefront treatment under Apple's review sections 3.1.3(b),(c),(f) and Play's payments policy. Neither vendor selection nor account enrollment is authorized here.

## Acceptance before enabling paid plans

| Scenario | Expected result |
| --- | --- |
| Active Personal upgrade; member of two organizations with different plans | Personal access stays with the individual. Each organization sees only its own tier and permissions. Switching does not ask the employee to pay again. |
| Personal purchase expires, is refunded or is revoked | Remove only the affected Personal entitlement after verified provider state. Do not touch memberships or organization access. |
| Organization plan lapses, or one employee's membership/role changes | Apply the change only to affected organization access. Other organizations and Personal remain intact. |
| Restore purchase, duplicate delivery of an event, account mismatch, or interrupted checkout | Only verified provider state changes access. Restores cannot transfer ownership, retries cannot double-grant, and a pending or failed payment does not unlock a plan. |
| Approved organization invoice or later M-Pesa workflow | Test status, receipts, failed/partial payments, refunds, reconciliation, support ownership and access changes on the web before enabling charges. Do not imply a mobile paywall or off-platform flow has been approved. |

Use [Apple’s StoreKit sandbox guidance](https://developer.apple.com/documentation/StoreKit/testing-at-all-stages-of-development-with-xcode-and-the-sandbox) and [Google Play Billing test guidance](https://developer.android.com/google/play/billing/test) when billing work is authorized. Sandbox success does not verify Kenyan payment availability, pricing or commercial/store approval.
