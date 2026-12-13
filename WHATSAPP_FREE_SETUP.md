# 100% Free Daily 9:00 AM WhatsApp Auto-Report Setup Guide

Is guide se aap **bina kisi paid plan ke** har roz subah **9:00 AM IST** par automatic Combined Attendance Excel (Approved + Rejected scans + Mobile Numbers + Reasons) WhatsApp par bhej sakte hain.

---

## Step 1: Free WhatsApp Sending Option Chunein

### Option A: Meta WhatsApp Cloud API (100% Free Tier — Individual Numbers)
Meta har mahine **1,000 free conversations** deta hai, aur yeh kabhi ban ya disconnect nahi hota:
1. [Meta for Developers](https://developers.facebook.com/) par free account banayein -> **Create App** -> **Business** -> **WhatsApp** add karein.
2. **API Setup** page se copy karein:
   - **Phone Number ID**
   - **Temporary / Permanent Access Token**
3. Admin Panel -> **WhatsApp Auto-Reports** me:
   - **Provider Mode**: `Meta WhatsApp Cloud API`
   - **Daily Send Time**: `09:00:00` (`Asia/Kolkata`)
   - **Auto-Send Enabled**: `Enabled`
   - **Recipients** me individual WhatsApp numbers (`919876543210`) add karein.

### Option B: Free Open-Source WhatsApp Gateway (Users + WhatsApp Groups `@g.us`)
Agar aapko **WhatsApp Groups** me bhi Excel bhejna hai (Meta Cloud API sirf individual numbers support karta hai):
1. Free open-source **Evolution API** ya **WAHA (WhatsApp HTTP API)** Docker container chalayein aur apne WhatsApp se QR scan karke link karein.
2. Admin Panel -> **WhatsApp Auto-Reports** me:
   - **Provider Mode**: `WhatsApp Gateway / Webhook`
   - **Gateway URL**: Apna Evolution/WAHA endpoint URL daalein.
   - **Recipients** me:
     - Individual number: `919876543210` (`USER`)
     - WhatsApp Group ID: `120363021234567890@g.us` (`GROUP`)

---

## Step 2: Render Free Tier par Subah 9:00 AM Exact Trigger (Free)

Render Free Tier 15 minute inactivity ke baad sleep ho jata hai. Isliye har roz subah **9:00 AM IST** par server ko wake-up + report send karne ke liye:
1. [cron-job.org](https://cron-job.org) par **free account** banayein.
2. **Create Cronjob** par click karein:
   - **URL**: `https://smart-attendance-api-vdhz.onrender.com/api/v1/admin/whatsapp/cron-trigger?secret=<YOUR_CSRF_SECRET>`
     *(Render Dashboard -> `smart-attendance-api-vdhz` -> **Environment** -> `CSRF_SECRET` ki value yahan daalein)*
   - **Schedule**: Every day at **09:00 AM** (`Asia/Kolkata` timezone select karein).
3. Save kar dein! Ab har roz subah 9:00 AM apne aap Excel generate hokar sabhi configured WhatsApp numbers aur groups par chala jayega.

