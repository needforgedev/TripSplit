**Product Name:** TripSplit  
**Version:** 1.0  
**Date:** 2026-07-16  
**Owner:** NeedForge

# 1\. Problem Snapshot (P-01)

**Core Problem:**  
Youth travel sports costs have spiraled out of control. Parents feel ripped off: spend is opaque, cumulative across a season, and hard to track, split fairly, or optimize. The result is wasted money, awkward payments, disputes — and kids priced out of sports because participation now depends on parents' income.

**User Evidence (source: X thread, Jul 8–9, 2026):**

* “What he spent on travel ball would pay for his son's tuition. All thrown out the window and spent on 'coaching'.” — @figviner  
* “Parents are tired of being ripped off so their kid can play a sport. Its time for Youth Sports Reform. Parents incomes should NOT determine if a kid can play a sport.” — @bobfescoe  
* “This current version \[of travel sports\] is just a buy-in social club for parents.” — @markallanbovair

**Target Audience:** Parents of youth athletes, group travelers, sports teams (25-45 age range).

# 2\. Market & Competitor Scan (P-04)

**Market Opportunity:** Large group travel \+ youth sports market.  
**Key Competitors:** Splitwise, Tricount, manual spreadsheets.  
**Differentiation:** Youth sports templates \+ smart cost optimization \+ season-long spend visibility (competitors only split single events; the real pain is cumulative “travel ball” spend across a season).

# 3\. Product Vision & Goals

**Vision Statement:**  
The easiest way to plan, track, split, and optimize group travel costs — so a parent's income never decides whether a kid gets to play.

# 4\. Feasibility & Risks (P-03)

**Technical Feasibility:** High  
**Build Time:** 4–6 weeks for MVP  
**Go / No-Go:** Go

# 5\. High-Level Roadmap

**MVP:** Core tracking \+ splitting  
**Phase 2:** Templates \+ optimization  
**Phase 3:** Advanced integrations

# 6\. Technical Architecture Overview (Build Specification)

**Proposed Tech Stack:**

* Frontend: react (web) \+ flutter (mobile)  
* Backend: Supabase (PostgreSQL \+ Auth \+ Realtime)  
* Payments: Stripe  
* Hosting: Vercel \+ Supabase

**Architecture:**

* Real-time collaborative database  
* Secure payment links  
* Receipt OCR \+ categorization

**Key Technical Decisions:**

* Use Supabase for fast MVP  
* Implement strong data privacy for group sharing

# 7\. Design Direction (High-Level)

**Style:** Clean, modern, travel-friendly with bright accents.  
**Key Principles:** Mobile-first, simple expense cards, visual summaries.

# 8\. Launch & Marketing Strategy (Launch Kit)

**Target Launch Date:** Q4 2026  
**Pricing:** Freemium (Basic free, Premium $4.99–9.99/mo)  
**Key Channels:** Reddit (r/travel, r/youthsports), Facebook groups, TikTok, Instagram Reels, the “Youth Sports Reform” conversation on X (cost-frustration threads are the exact audience)  
**Marketing Assets Needed:**

* Landing page with demo video  
* Social media templates  
* App Store / Play Store screenshots  
* Email sequence for waitlist

**Launch Plan:** Soft launch to beta users → Public launch with promo code.

# 9\. Handoff & Maintenance Plan

**Documentation:** Full README, API docs, setup guide.  
**Monitoring:** Error tracking (Sentry), usage analytics.  
**Support:** In-app help \+ email.

# 10\. Decision Log & Next Steps

\- 2026-07-16: Aligned problem statement, user evidence, and differentiation with the source X thread (@bobfescoe, @markallanbovair, @figviner — Jul 8–9, 2026). Replaced an unsourced quote with verbatim quotes from the thread.  
\- Next: Build landing page and run validation interviews.

PRD

**Product Name:** TripSplit  
**Version:** 1.0  
**Date:** 2026-07-16

# 1\. Product Overview

**Vision:** Make group travel expense management effortless and fair.  
**Problem Solved:** Youth sports families are being priced out by opaque, cumulative travel costs. TripSplit fixes manual tracking, awkward splitting, invisible season-long spend, and lack of cost optimization in group trips (especially youth sports).  
**Target Users:** Parents organizing youth sports trips, group travelers, and team coordinators.

# 2\. Goals & Success Metrics

**Business Goals:** Reach 10k active users in first 6 months, $5k MRR.  
**Success KPIs:**

* 40%+ of users create 2+ trips  
* 30% conversion to paid plan  
* High NPS (\>70)

# 3\. User Stories & Features

## Must Have (MVP)

* As a user, I want to create a trip and add expenses so that everything is tracked in one place.  
* As a user, I want to split expenses fairly (equal, by percentage, custom) so that payments are transparent.  
* As a user, I want real-time balance updates and settlement suggestions.  
* As a user, I want to export reports and receipts.

## Should Have

* Youth sports trip templates (flights, hotels, meals, equipment).  
* Cost optimization suggestions.  
* Season-level spend dashboard: total cost across all trips in a season, per-family cost reports (“what travel ball actually cost you this year”).  
* Receipt scanning (AI).

## Could Have

* Group voting on expenses.  
* Integration with booking sites.

# 4\. Functional Requirements

* Real-time collaborative expense tracking  
* Multiple split methods  
* Payment requests via links  
* Multi-currency support (basic)

# 5\. Non-Functional Requirements

* Performance: Load \< 2s  
* Security: Secure payment data  
* Mobile-first responsive design

# 6\. Technical Architecture Details

**Tech Stack:** Next.js \+ Supabase \+ Stripe  
**Key Decisions:** Real-time with Supabase, simple backend.

# 7\. Design Direction & UX Requirements

**Style:** Clean, colorful, travel-inspired.  
**Key Flows:** Create Trip → Add Expense → Split & Settle.

# 8\. Handoff & Maintenance Requirements

**Documentation:** Full README, setup guide, API docs.  
**Monitoring:** Error tracking \+ usage analytics.

# 9\. Launch & Marketing Requirements

**Onboarding:** Simple trip creation wizard.  
**Pricing:** Free for basic, Premium for advanced features.  
**Marketing Needs:** Landing page, demo videos, testimonials.

# 10\. Out of Scope, Assumptions & Dependencies

**Out of Scope:** Full accounting software, flight booking engine.  
**Assumptions:** Users have smartphones, willing to use digital splitting.

# 11\. Open Questions

* Best payment integration method?  
* Should scope extend beyond trips to all youth-sports spend (registration, coaching fees, equipment)? The source thread's frustration includes money “spent on 'coaching'”, not just travel.

