/**
 * Pehunt B2B Travel & Rail Distribution Portal Configuration & API Samples
 */

window.PEHUNT_PORTAL = {
  brandName: "Pehunt",
  legalEntity: "Pehunt Solution (OPC) Private Limited",
  address: "H-73, G.05, Sector-63, Noida, Gautam Buddha Nagar, Uttar Pradesh, 201301, India",
  supportEmail: "support@pehunt.in",
  apiEmail: "api@pehunt.in",
  hours: "24/7 Agent Helpdesk (Hindi, English & Regional Desks)"
};

window.PEHUNT_API_SAMPLES = {
  json: `{
  "status": "SUCCESS",
  "partner": "PEHUNT_B2B_HUB",
  "route": { "from": "NDLS", "to": "BSB", "date": "2026-12-10" },
  "trains": [
    {
      "trainNo": "22436",
      "name": "Vande Bharat Express",
      "class": "EC",
      "availableSeats": 42,
      "netFareINR": 2945.00,
      "gstCreditEligible": true,
      "agentCashINR": 110.00
    },
    {
      "trainNo": "22416",
      "name": "NDLS-BSB Vande Bharat",
      "class": "CC",
      "availableSeats": 118,
      "netFareINR": 1590.00,
      "gstCreditEligible": true,
      "agentCashINR": 65.00
    }
  ]
}`,
  xml: `<?xml version="1.0" encoding="UTF-8"?>
<PehuntAvailabilityResponse version="2.4">
  <PartnerCredentials status="ACTIVE" gstBilling="100_PERCENT_ITC" />
  <DomesticInventory currency="INR" surcharge="0.00">
    <Property code="DEL-PALACE-108" name="Heritage Palace Suite">
      <ContractType>DIRECT_DOMESTIC_CONTRACT</ContractType>
      <CheckInGuarantee>CONFIRMED_FRONT_DESK</CheckInGuarantee>
      <RefundPolicy refundable="true" window="FLEXIBLE_98" />
      <NetRate>6420.00</NetRate>
      <GSTAmount rate="12%">770.40</GSTAmount>
    </Property>
  </DomesticInventory>
</PehuntAvailabilityResponse>`,
  webhook: `{
  "event": "VOUCHER_ISSUED",
  "bookingId": "PH-B2B-904821",
  "timestamp": "2026-12-02T13:55:10+05:30",
  "productType": "PAN_INDIA_RAIL_PASS",
  "smartPayWalletDeductedINR": 2945.00,
  "agentCashCreditedINR": 110.00,
  "gstInvoiceUrl": "https://api.pehunt.in/v2/invoices/PH-B2B-904821.pdf"
}`
};
