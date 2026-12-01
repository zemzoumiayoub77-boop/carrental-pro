import type { LegalContent } from "./documents";

/** DRAFTS — translation of the French drafts; the French version prevails. To be approved by a lawyer. */
export const en: LegalContent = {
  rental: {
    title: "General rental terms",
    metaDescription: "General terms for self-drive car rental with {company}.",
    intro:
      "These general rental terms apply to every self-drive vehicle rental with {company}, {address}. They complete the rental agreement signed when the car is handed over; if they conflict, the signed agreement prevails.",
    sections: [
      {
        title: "1. Booking",
        paragraphs: [
          "A request sent through the website, by phone or on WhatsApp is only a request: {company} is bound only once our team has explicitly confirmed it (e-mail, WhatsApp or phone).",
          "The price shown with the request is calculated from current rates, the length of rental, the options chosen and any delivery fee. The confirmed price is the one in the confirmation.",
          "Customers can follow their request on the “Track my booking” page with their reference and phone number.",
        ],
      },
      {
        title: "2. Driver and documents",
        paragraphs: [
          "The main driver and any additional driver must show, at handover, a valid ID (national ID card or passport) and a valid driving licence for the vehicle.",
          "The minimum age and licence seniority are shown for each vehicle. Any driver not declared in the agreement is forbidden and may void the insurance cover.",
        ],
      },
      {
        title: "3. Price, payment and deposit",
        paragraphs: [
          "Unless stated otherwise, the price includes rental for the agreed period and the basic insurance stated in the agreement. Options and delivery fees are charged in addition when chosen.",
          "Payment is made at the agency at handover, in cash, by card on the agency's payment terminal or by bank transfer. No online payment is offered on the website.",
          "A deposit, whose amount is shown before booking, is taken at handover. It is returned at the end of the rental, minus any amounts due (missing fuel, damage not covered, fines, late fees). A receipt is issued for every payment.",
        ],
      },
      {
        title: "4. Handover and return",
        paragraphs: [
          "A joint vehicle inspection is carried out at pickup and at return. Please report any damage not recorded immediately.",
          "The car is returned on the agreed date, time and place, clean and with the same fuel level as at pickup. Beyond the grace period set by the agency, an extra day may be charged.",
        ],
      },
      {
        title: "5. Use of the vehicle",
        paragraphs: [
          "The vehicle must be driven carefully, in accordance with the Highway Code, and only within Morocco unless agreed in writing beforehand.",
          "In particular, sub-renting, paid transport of people or goods, racing, driving under the influence of alcohol or drugs and carrying dangerous goods are forbidden.",
        ],
      },
      {
        title: "6. Insurance, accident and theft",
        paragraphs: [
          "The vehicle is covered by the insurance described in the rental agreement, which states the applicable excess and exclusions.",
          "In case of accident, breakdown or theft, inform {company} immediately ({phone}) and, where needed, the authorities; an accident report or police report must be made.",
        ],
      },
      {
        title: "7. Fines and offences",
        paragraphs: [
          "The customer is responsible for offences committed during the rental (speeding, parking, tolls). Fines received by {company} may be recharged with the handling fee stated in the agreement.",
        ],
      },
      {
        title: "8. Changes and cancellation",
        paragraphs: [
          "Date changes depend on availability and may change the price. Changes or cancellations can be requested on WhatsApp or by phone.",
          "Cancellation conditions are stated in the confirmation (no advance payment is taken online). [TO BE COMPLETED BY THE OWNER AND THE LAWYER]",
        ],
      },
      { title: "9. Personal data", paragraphs: ["Data needed for the booking and the agreement is processed as described in our privacy policy."] },
      {
        title: "10. Complaints and governing law",
        paragraphs: [
          "Complaints can be sent to {email} or to the agency's address. We always look for an amicable solution first.",
          "These terms are governed by Moroccan law. [Competent court and legal references (including consumer protection law no. 31-08) TO BE CONFIRMED BY THE LAWYER]",
        ],
      },
    ],
  },
  terms: {
    title: "Website terms of use",
    metaDescription: "Terms of use of the {company} website.",
    intro: "These terms govern the use of the {company} website. By using the website you accept them.",
    sections: [
      {
        title: "1. Publisher",
        paragraphs: [
          "The website is published by {company}, {address}. Contact: {email}, phone {phone}.",
          "[Legal form, trade register, ICE, tax ID and publication manager TO BE COMPLETED BY THE OWNER]",
        ],
      },
      {
        title: "2. Purpose",
        paragraphs: ["The website presents the fleet and indicative prices, lets you send a booking request and follow its status. It does not take any online payment."],
      },
      {
        title: "3. Availability and prices",
        paragraphs: ["Availability and prices are calculated in real time but remain indicative until our team confirms. Photos are not contractual."],
      },
      {
        title: "4. Fair use",
        paragraphs: [
          "You agree to provide accurate information and not to misuse the website (automated submissions, fake requests, intrusion attempts). An anti-bot check (Cloudflare Turnstile) protects the forms; abusive requests may be refused.",
        ],
      },
      { title: "5. Intellectual property", paragraphs: ["The name, logo, texts and photos belong to {company} or their authors. Reproduction without permission is forbidden."] },
      {
        title: "6. Liability",
        paragraphs: ["We do our best to keep the website available and accurate, without being able to guarantee it at all times. Links to third-party services (WhatsApp, maps, social networks) are the responsibility of those services."],
      },
      { title: "7. Personal data and cookies", paragraphs: ["See our privacy policy and our cookies policy."] },
      {
        title: "8. Changes and governing law",
        paragraphs: ["These terms may change; the current version and date are shown on this page. They are governed by Moroccan law. [TO BE CONFIRMED BY THE LAWYER]"],
      },
    ],
  },
  privacy: {
    title: "Privacy policy",
    metaDescription: "How {company} collects, uses and protects your personal data.",
    intro: "This policy explains what personal data {company} processes when you use the website or rent a car, why, for how long, and what your rights are.",
    sections: [
      {
        title: "1. Data controller",
        paragraphs: [
          "{company}, {address}. Contact for any question about your data: {email}.",
          "[CNDP declaration or authorisation number (law no. 09-08) TO BE OBTAINED AND COMPLETED]",
        ],
      },
      {
        title: "2. Data collected",
        paragraphs: [
          "With a booking request: name, phone, e-mail (optional), date of birth, licence date (optional), nationality (optional), flight number (optional), dates, places, vehicle and options, optional message.",
          "At handover: ID and licence details needed for the agreement, payments and deposit (amount, method, date). No card number or security code is ever stored: card payments are taken on the agency terminal.",
          "Technical data: IP address (abuse protection and request limits) and strictly necessary cookies (see the cookies policy).",
        ],
      },
      {
        title: "3. Purposes",
        paragraphs: [
          "Handling and answering your request, drawing up and performing the rental agreement, managing payments and the deposit, meeting legal and accounting obligations, protecting the website against abuse, sending e-mails about your booking (acknowledgement, confirmation, refusal, cancellation).",
          "We send no advertising and never sell your data.",
        ],
      },
      {
        title: "4. Recipients and service providers",
        paragraphs: [
          "Your data is accessible only to authorised {company} staff (individual accounts, activity log).",
          "Technical providers: Supabase (database and authentication), the website host, Cloudflare (Turnstile anti-bot check) and Resend (e-mail delivery). When you contact us on WhatsApp, your messages are subject to WhatsApp's terms.",
          "[Server locations and any transfer of data outside Morocco TO BE DESCRIBED AND AUTHORISED BY THE CNDP IF REQUIRED]",
        ],
      },
      {
        title: "5. Retention",
        paragraphs: ["Requests that did not lead to a rental: [period TO BE DEFINED, e.g. 12 months]. Agreements, payments and accounting records: period required by law [TO BE SPECIFIED]. Security logs: [period TO BE DEFINED]."],
      },
      {
        title: "6. Security",
        paragraphs: ["Data is protected by individual access, two-step verification for the owner, encrypted connections (HTTPS) and strict access rules in the database. Any scanned ID documents are stored in a private space."],
      },
      {
        title: "7. Your rights",
        paragraphs: ["Under law no. 09-08 you have the right of access, rectification and objection on legitimate grounds. To exercise them, write to {email} with your name and phone number. You can also contact the CNDP (www.cndp.ma)."],
      },
      { title: "8. Changes", paragraphs: ["The version and date of this policy are shown on this page. Each booking request records the version accepted."] },
    ],
  },
  cookies: {
    title: "Cookies policy",
    metaDescription: "Cookies used by the {company} website.",
    intro:
      "The website uses no advertising cookies and no audience measurement tools. It only uses cookies that are strictly necessary for it to work, which is why no consent banner is shown. If measurement tools were added later, your consent would be asked first.",
    sections: [
      {
        title: "1. Cookies used",
        paragraphs: [
          "NEXT_LOCALE — remembers the language you chose (French, Arabic or English). Duration: 1 year.",
          "crp_request — shows the summary of your request right after sending it, only in your browser. Duration: 24 hours.",
          "sb-…-auth-token — secure session of the staff area, only for signed-in team members. Duration: the session.",
        ],
      },
      {
        title: "2. Anti-bot check",
        paragraphs: ["Forms (booking request, tracking, staff sign-in) use Cloudflare Turnstile to block bots. The service processes technical data from your browser to run the check; see Cloudflare's privacy policy."],
      },
      { title: "3. Third-party services", paragraphs: ["WhatsApp buttons, map links and social networks open those services, which apply their own cookie rules."] },
      {
        title: "4. Managing cookies",
        paragraphs: ["You can delete or block cookies in your browser settings; some features (remembered language, request summary, staff sign-in) will then stop working."],
      },
    ],
  },
};
