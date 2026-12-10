import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { isDemoMode } from "@/lib/env";
import {
  buildVisualSignatureVector,
  computeWeightedMatch,
  generateVerificationQuestions,
  runIntakeAgent,
} from "@/lib/agents/intelligence";
import { DEFAULT_MATCH_WEIGHTS } from "@/lib/agents/types";
import {
  AGENT_NAMES,
  DEMO_PERSONA_EMAILS,
  FLAG_STATUS,
  MATCH_STATUS,
  MODERATION_STATUS,
  NOTIFICATION_TYPE,
  RECOVERY_STAGE,
  REPORT_STATUS,
  ROLES,
  VERIFICATION_OUTCOME,
} from "@/lib/constants";

/**
 * bcrypt work factor for seeded accounts. Matches `src/lib/auth.ts` so demo
 * logins have the same timing profile as real accounts.
 */
const SEED_BCRYPT_COST = 12;
/** Published demo credentials (shown on the sign-in page; demo mode only). */
const DEMO_STUDENT_PASSWORD = "DemoPass123!";
const DEMO_ADMIN_PASSWORD = "AdminPass123!";

let seedPromise: Promise<void> | null = null;
/** Once the database is known to hold users, skip the per-request count query. */
let databaseHasUsers = false;

/**
 * Seeds the demo dataset the first time an empty database is used. Runs only
 * in demo mode, so a production deployment never receives demo personas with
 * published passwords. Concurrent callers share one in-flight seed.
 */
export async function ensureSeeded(): Promise<void> {
  if (!isDemoMode() || databaseHasUsers) return;

  if ((await prisma.user.count()) > 0) {
    databaseHasUsers = true;
    return;
  }

  seedPromise ??= seedDatabase().finally(() => {
    seedPromise = null;
  });
  await seedPromise;
  databaseHasUsers = true;
}

/**
 * Writes the demo campus, personas, reports, matches, conversations and audit
 * trail. With `forceReset`, wipes every table first; otherwise it is a no-op
 * when users already exist.
 */
export async function seedDatabase(forceReset = false): Promise<void> {
  if (forceReset) {
    await prisma.auditLog.deleteMany();
    await prisma.reportFlag.deleteMany();
    await prisma.notification.deleteMany();
    await prisma.message.deleteMany();
    await prisma.conversation.deleteMany();
    await prisma.recoveryCase.deleteMany();
    await prisma.verificationAttempt.deleteMany();
    await prisma.verificationQuestion.deleteMany();
    await prisma.potentialMatch.deleteMany();
    await prisma.itemAttribute.deleteMany();
    await prisma.itemImage.deleteMany();
    await prisma.lostReport.deleteMany();
    await prisma.foundReport.deleteMany();
    await prisma.user.deleteMany();
    await prisma.campusLocation.deleteMany();
    await prisma.institution.deleteMany();
  } else {
    const count = await prisma.user.count();
    if (count > 0) return;
  }

  const [demoHash, adminHash] = await Promise.all([
    bcrypt.hash(DEMO_STUDENT_PASSWORD, SEED_BCRYPT_COST),
    bcrypt.hash(DEMO_ADMIN_PASSWORD, SEED_BCRYPT_COST),
  ]);

  // 1. Institutions
  const northbridge = await prisma.institution.create({
    data: {
      name: "Northbridge University",
      slug: "northbridge-university",
      domain: "northbridge.edu",
      city: "Boston, MA",
      securityOffice: "Student Union Room 104 (24/7 Campus Safety Desk)",
    },
  });

  await prisma.institution.create({
    data: {
      name: "Oakridge Tech Institute",
      slug: "oakridge-tech",
      domain: "oakridge.edu",
      city: "Seattle, WA",
      securityOffice: "Innovation Commons Ground Floor Security",
    },
  });

  // 2. Campus Locations
  const locationsData = [
    {
      name: "Central Science Library",
      buildingCode: "CSL",
      zone: "North Quad",
      description: "4-story library, silent study pods on floors 2-4, front info desk",
      latitude: 42.3601,
      longitude: -71.0942,
      mapX: 34,
      mapY: 28,
      isSafeHub: true,
    },
    {
      name: "Student Union & Dining Commons",
      buildingCode: "SUD",
      zone: "Central Plaza",
      description: "Main food court, lounge booths, Campus Safety Desk (Rm 104)",
      latitude: 42.3591,
      longitude: -71.0931,
      mapX: 52,
      mapY: 48,
      isSafeHub: true,
    },
    {
      name: "Engineering Innovation Hall",
      buildingCode: "EIH",
      zone: "East Campus",
      description: "Lecture halls E-101 to E-305 and robotics makerspace",
      latitude: 42.3612,
      longitude: -71.0908,
      mapX: 74,
      mapY: 32,
      isSafeHub: false,
    },
    {
      name: "Campus Recreation & Aquatics Center",
      buildingCode: "REC",
      zone: "South Field",
      description: "Gymnasium, lockers, track, and smoothie kiosk",
      latitude: 42.3568,
      longitude: -71.0958,
      mapX: 28,
      mapY: 74,
      isSafeHub: false,
    },
    {
      name: "Main Campus Security Desk",
      buildingCode: "SEC",
      zone: "Central Plaza",
      description: "24/7 staffed Campus Police & Lost Property Safe Hub",
      latitude: 42.3587,
      longitude: -71.0928,
      mapX: 50,
      mapY: 60,
      isSafeHub: true,
    },
    {
      name: "West Residence Courtyard",
      buildingCode: "WRC",
      zone: "West Dorms",
      description: "Outdoor benches, bike racks, and mailroom lobby",
      latitude: 42.3596,
      longitude: -71.0982,
      mapX: 16,
      mapY: 46,
      isSafeHub: false,
    },
    {
      name: "Arts & Humanities Auditorium",
      buildingCode: "AHA",
      zone: "South Quad",
      description: "Main theater, cafe terrace, and practice rooms",
      latitude: 42.3574,
      longitude: -71.0918,
      mapX: 68,
      mapY: 70,
      isSafeHub: false,
    },
  ];

  const locations = [];
  for (const loc of locationsData) {
    locations.push(
      await prisma.campusLocation.create({
        data: { ...loc, institutionId: northbridge.id },
      })
    );
  }
  const [lib, union, eng, rec, , westDorm, arts] = locations;

  // 3. Users
  const maya = await prisma.user.create({
    data: {
      name: "Maya Lin",
      email: DEMO_PERSONA_EMAILS.maya,
      passwordHash: demoHash,
      role: ROLES.STUDENT,
      institutionId: northbridge.id,
      phone: "+1 (617) 555-0142",
      emailVerified: true,
      isDemo: true,
    },
  });

  const alex = await prisma.user.create({
    data: {
      name: "Alex Rivera",
      email: DEMO_PERSONA_EMAILS.alex,
      passwordHash: demoHash,
      role: ROLES.STUDENT,
      institutionId: northbridge.id,
      phone: "+1 (617) 555-0188",
      emailVerified: true,
      isDemo: true,
    },
  });

  const jordan = await prisma.user.create({
    data: {
      name: "Jordan Patel",
      email: DEMO_PERSONA_EMAILS.jordan,
      passwordHash: demoHash,
      role: ROLES.STUDENT,
      institutionId: northbridge.id,
      phone: "+1 (617) 555-0164",
      emailVerified: true,
      isDemo: true,
    },
  });

  const samira = await prisma.user.create({
    data: {
      name: "Samira Khan",
      email: DEMO_PERSONA_EMAILS.samira,
      passwordHash: demoHash,
      role: ROLES.STUDENT,
      institutionId: northbridge.id,
      emailVerified: true,
      isDemo: true,
    },
  });

  const admin = await prisma.user.create({
    data: {
      name: "Officer Elena Vance",
      email: DEMO_PERSONA_EMAILS.admin,
      passwordHash: adminHash,
      role: ROLES.ADMIN,
      institutionId: northbridge.id,
      phone: "+1 (617) 555-0911",
      emailVerified: true,
      isDemo: true,
    },
  });

  const now = Date.now();
  const hoursAgo = (h: number) => new Date(now - h * 3600 * 1000);
  const daysAgo = (d: number) => new Date(now - d * 24 * 3600 * 1000);

  // 4. Lost Reports
  const lostLaptopIntake = runIntakeAgent({
    title: 'Space Gray MacBook Pro 14" (M3)',
    category: "Electronics",
    description:
      "Left my 14-inch MacBook Pro in a dark matte snap-on shell near the quiet study pods on floor 3 of Central Science Library. Has a small orange fox sticker on the bottom right corner.",
    brand: "Apple",
    model: "MacBook Pro 14 M3",
    color: "Space Gray",
    distinctiveMarks: "Orange geometric fox sticker + tiny scratch near USB-C port",
  });

  const lostLaptop = await prisma.lostReport.create({
    data: {
      reportCode: "LST-4821-MBP",
      userId: maya.id,
      institutionId: northbridge.id,
      campusLocationId: lib.id,
      title: 'Space Gray MacBook Pro 14" (M3)',
      category: "Electronics",
      description:
        "Left my 14-inch MacBook Pro in a dark matte snap-on shell near the quiet study pods on floor 3 of Central Science Library. Has a small orange fox sticker on the bottom right corner.",
      brand: "Apple",
      model: "MacBook Pro 14 M3",
      color: "Space Gray",
      distinctiveMarks: "Orange geometric fox sticker + tiny scratch near USB-C port",
      approxValue: "$1,850",
      privateNotes: "Lock screen wallpaper shows Mt. Rainier sunrise; account username is mayalin.",
      dateLost: hoursAgo(18),
      timeLost: "4:30 PM",
      locationDetails: "Floor 3, Pod 3B next to window outlets",
      publicAreaLabel: "Central Science Library (North Quad)",
      preferredContact: "IN_APP",
      shareContactConsent: false,
      rewardInfo: "Coffee & gratitude!",
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: lostLaptopIntake.summary,
      aiKeywords: JSON.stringify(lostLaptopIntake.extractedKeywords),
      images: {
        create: [
          {
            url: "/demo-items/macbook.svg",
            fileName: "macbook-pro-reference.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1840,
            aiCategory: "Electronics",
            aiColor: "Space Gray",
            aiBrand: "Apple",
            aiTags: JSON.stringify(["laptop", "macbook", "apple", "space gray", "sticker"]),
            aiSummary: "AI-assisted scan: 14-inch Space Gray laptop with corner sticker marker.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Electronics",
                color: "Space Gray",
                brand: "Apple",
                tags: ["laptop", "macbook", "sticker", "fox"],
                title: "Space Gray MacBook Pro 14",
              })
            ),
          },
        ],
      },
      attributes: {
        create: lostLaptopIntake.extractedAttributes.map((a) => ({
          key: a.key,
          value: a.value,
          isPrivate: Boolean(a.isPrivate),
        })),
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const lostIdIntake = runIntakeAgent({
    title: "Northbridge Student ID Card & Lanyard",
    category: "ID & Cards",
    description:
      "Blue campus lanyard with plastic badge holder containing my Northbridge Student ID card and transit pass.",
    brand: "Northbridge",
    color: "Blue",
    distinctiveMarks: "Small brass star pin clipped to the lanyard fabric",
  });

  await prisma.lostReport.create({
    data: {
      reportCode: "LST-3109-IDC",
      userId: jordan.id,
      institutionId: northbridge.id,
      campusLocationId: union.id,
      title: "Northbridge Student ID Card & Lanyard",
      category: "ID & Cards",
      description:
        "Blue campus lanyard with plastic badge holder containing my Northbridge Student ID card and transit pass.",
      brand: "Northbridge",
      model: "2026 Campus SmartID",
      color: "Blue",
      distinctiveMarks: "Small brass star pin clipped to the lanyard fabric",
      approxValue: "$35 replacement",
      privateNotes: "ID ends in 8842; transit pass has a silver holographic corner sticker.",
      dateLost: daysAgo(1),
      timeLost: "12:15 PM",
      locationDetails: "Near the mezzanine booths above dining hall",
      publicAreaLabel: "Student Union & Dining Commons (Central Plaza)",
      preferredContact: "IN_APP",
      shareContactConsent: true,
      status: REPORT_STATUS.OPEN,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: lostIdIntake.summary,
      aiKeywords: JSON.stringify(lostIdIntake.extractedKeywords),
      images: {
        create: [
          {
            url: "/demo-items/idcard.svg",
            fileName: "student-id-lanyard.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1620,
            aiCategory: "ID & Cards",
            aiColor: "Blue",
            aiBrand: "Northbridge",
            aiTags: JSON.stringify(["id", "card", "lanyard", "blue", "badge"]),
            aiSummary: "AI-assisted scan: Blue campus ID badge with lanyard attachment.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "ID & Cards",
                color: "Blue",
                brand: "Northbridge",
                tags: ["id", "card", "lanyard", "badge"],
                title: "Student ID Card",
              })
            ),
          },
        ],
      },
      attributes: {
        create: lostIdIntake.extractedAttributes.map((a) => ({
          key: a.key,
          value: a.value,
          isPrivate: false,
        })),
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const lostHeadphones = await prisma.lostReport.create({
    data: {
      reportCode: "LST-5592-WHX",
      userId: maya.id,
      institutionId: northbridge.id,
      campusLocationId: eng.id,
      title: "Sony WH-1000XM5 Matte Black Headphones",
      category: "Electronics",
      description:
        "Matte black over-ear wireless noise-canceling headphones left in Room E-204 after Robotics Seminar. Soft gray fabric zip case might still be attached.",
      brand: "Sony",
      model: "WH-1000XM5",
      color: "Black",
      distinctiveMarks: "Neon pink braided short audio cable inside the case pocket",
      approxValue: "$350",
      privateNotes: "Bluetooth device name is Maya-XM5.",
      dateLost: daysAgo(2),
      timeLost: "2:40 PM",
      locationDetails: "Engineering Innovation Hall E-204 row 3",
      publicAreaLabel: "Engineering Innovation Hall (East Campus)",
      preferredContact: "IN_APP",
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Electronics (Sony WH-1000XM5).",
      aiKeywords: JSON.stringify(["sony", "wh-1000xm5", "headphones", "black", "wireless", "case"]),
      images: {
        create: [
          {
            url: "/demo-items/headphones.svg",
            fileName: "sony-xm5-black.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1710,
            aiCategory: "Electronics",
            aiColor: "Black",
            aiBrand: "Sony",
            aiTags: JSON.stringify(["headphones", "sony", "black", "wireless"]),
            aiSummary: "AI-assisted scan: Over-ear matte black wireless headphones.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Electronics",
                color: "Black",
                brand: "Sony",
                tags: ["headphones", "sony", "wireless"],
                title: "Sony WH-1000XM5 Headphones",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const lostWallet = await prisma.lostReport.create({
    data: {
      reportCode: "LST-6044-WLT",
      userId: samira.id,
      institutionId: northbridge.id,
      campusLocationId: arts.id,
      title: "Brown Fossil Leather Bifold Wallet",
      category: "Wallets & Cash",
      description:
        "Dark chestnut brown leather bifold wallet dropped somewhere between the auditorium lobby and the cafe terrace.",
      brand: "Fossil",
      color: "Brown",
      distinctiveMarks: "Embossed initials S.K. on inner right flap",
      approxValue: "$90 + cards",
      privateNotes: "Contains library card, transit card, and a polaroid photo.",
      dateLost: daysAgo(2),
      timeLost: "6:10 PM",
      locationDetails: "Row G seat 12 or cafe patio",
      publicAreaLabel: "Arts & Humanities Auditorium (South Quad)",
      preferredContact: "IN_APP",
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Wallets & Cash (Fossil Brown Leather).",
      aiKeywords: JSON.stringify(["wallet", "fossil", "brown", "leather", "bifold"]),
      images: {
        create: [
          {
            url: "/demo-items/wallet.svg",
            fileName: "brown-leather-wallet.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1580,
            aiCategory: "Wallets & Cash",
            aiColor: "Brown",
            aiBrand: "Fossil",
            aiTags: JSON.stringify(["wallet", "brown", "leather", "fossil"]),
            aiSummary: "AI-assisted scan: Chestnut brown stitched leather wallet.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Wallets & Cash",
                color: "Brown",
                brand: "Fossil",
                tags: ["wallet", "leather", "brown"],
                title: "Brown Fossil Leather Wallet",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  await prisma.lostReport.create({
    data: {
      reportCode: "LST-7218-APD",
      userId: samira.id,
      institutionId: northbridge.id,
      campusLocationId: rec.id,
      title: "Apple AirPods Pro (2nd Gen) White Case",
      category: "Electronics",
      description:
        "White MagSafe charging case with both AirPods Pro earbuds inside. Dropped near locker bank B after evening spin class.",
      brand: "Apple",
      model: "AirPods Pro 2",
      color: "White",
      distinctiveMarks: "Tiny blue paint dot near the hinge",
      dateLost: daysAgo(4),
      timeLost: "7:45 PM",
      publicAreaLabel: "Campus Recreation & Aquatics Center (South Field)",
      preferredContact: "IN_APP",
      status: REPORT_STATUS.OPEN,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Electronics (Apple AirPods Pro 2).",
      aiKeywords: JSON.stringify(["apple", "airpods", "earbuds", "white", "case"]),
      images: {
        create: [
          {
            url: "/demo-items/airpods.svg",
            fileName: "airpods-pro-white.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1210,
            aiCategory: "Electronics",
            aiColor: "White",
            aiBrand: "Apple",
            aiTags: JSON.stringify(["airpods", "apple", "white", "earbuds"]),
            aiSummary: "AI-assisted scan: Compact white wireless earbud charging case.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Electronics",
                color: "White",
                brand: "Apple",
                tags: ["airpods", "white", "earbuds"],
                title: "Apple AirPods Pro White Case",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const lostBackpackResolved = await prisma.lostReport.create({
    data: {
      reportCode: "LST-1093-BPK",
      userId: samira.id,
      institutionId: northbridge.id,
      campusLocationId: westDorm.id,
      title: "Charcoal North Face Recon Backpack",
      category: "Bags & Backpacks",
      description:
        "Charcoal gray backpack with orange zipper pull tab and chemistry lab binder inside.",
      brand: "North Face",
      model: "Recon",
      color: "Gray",
      distinctiveMarks: "Orange paracord pull on front pocket",
      dateLost: daysAgo(7),
      timeLost: "9:00 AM",
      publicAreaLabel: "West Residence Courtyard (West Dorms)",
      preferredContact: "IN_APP",
      status: REPORT_STATUS.RESOLVED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Bags & Backpacks (North Face Recon).",
      aiKeywords: JSON.stringify(["backpack", "north face", "charcoal", "gray", "orange"]),
      images: {
        create: [
          {
            url: "/demo-items/backpack.svg",
            fileName: "northface-backpack.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1620,
            aiCategory: "Bags & Backpacks",
            aiColor: "Gray",
            aiBrand: "North Face",
            aiTags: JSON.stringify(["backpack", "gray", "north face", "bag"]),
            aiSummary: "AI-assisted scan: Charcoal commuter backpack with orange zipper pull.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Bags & Backpacks",
                color: "Gray",
                brand: "North Face",
                tags: ["backpack", "bag", "gray"],
                title: "Charcoal North Face Backpack",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  // 5. Found Reports
  const foundLaptop = await prisma.foundReport.create({
    data: {
      reportCode: "FND-9012-MBP",
      userId: alex.id,
      institutionId: northbridge.id,
      campusLocationId: lib.id,
      title: "Apple MacBook Pro 14-inch (Dark Gray Case)",
      category: "Electronics",
      description:
        "Found unattended on a desk in the 3rd floor silent study section of Central Science Library. Placed it in protective custody until owner verifies.",
      brand: "Apple",
      model: "MacBook Pro 14",
      color: "Space Gray",
      visibleDetails: "Matte dark protective shell with an orange animal sticker on corner",
      privateVerification:
        "Orange geometric fox sticker on lower right lid, lock screen wallpaper is snow-capped mountain sunrise, login profile reads mayalin.",
      dateFound: hoursAgo(14),
      timeFound: "5:45 PM",
      locationDetails: "Floor 3 quiet pod 3B",
      publicAreaLabel: "Central Science Library (North Quad)",
      custodyLocation: "Turned in to Central Science Library Front Desk (locked cabinet)",
      handoverPreference: "Meet at Central Science Library Info Desk or Main Campus Security",
      canDeliverToSecurity: true,
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Electronics (Apple MacBook Pro 14).",
      aiKeywords: JSON.stringify(["apple", "macbook", "pro", "space gray", "laptop", "sticker"]),
      images: {
        create: [
          {
            url: "/demo-items/macbook.svg",
            fileName: "found-macbook-lib.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1840,
            aiCategory: "Electronics",
            aiColor: "Space Gray",
            aiBrand: "Apple",
            aiTags: JSON.stringify(["laptop", "macbook", "apple", "space gray", "sticker"]),
            aiSummary: "AI-assisted scan: Space Gray laptop in dark shell with orange sticker.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Electronics",
                color: "Space Gray",
                brand: "Apple",
                tags: ["laptop", "macbook", "sticker", "fox"],
                title: "Apple MacBook Pro 14",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const foundWallet = await prisma.foundReport.create({
    data: {
      reportCode: "FND-8340-WLT",
      userId: alex.id,
      institutionId: northbridge.id,
      campusLocationId: arts.id,
      title: "Brown Leather Bifold Wallet Found Near Auditorium",
      category: "Wallets & Cash",
      description:
        "Picked up a brown leather wallet on the stone steps outside Arts & Humanities Auditorium terrace.",
      brand: "Fossil",
      color: "Brown",
      visibleDetails: "Stitched chestnut leather bifold",
      privateVerification:
        "Embossed initials S.K. inside right fold, contains Northbridge library card, transit card, and a polaroid snapshot.",
      dateFound: daysAgo(1),
      timeFound: "8:05 PM",
      locationDetails: "Stone steps outside auditorium cafe patio",
      publicAreaLabel: "Arts & Humanities Auditorium (South Quad)",
      custodyLocation: "Main Campus Security Desk (Property Safe #14)",
      handoverPreference: "Campus Security Desk verification pickup",
      canDeliverToSecurity: true,
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Wallets & Cash (Brown Leather Wallet).",
      aiKeywords: JSON.stringify(["wallet", "brown", "leather", "fossil", "bifold"]),
      images: {
        create: [
          {
            url: "/demo-items/wallet.svg",
            fileName: "found-leather-wallet.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1580,
            aiCategory: "Wallets & Cash",
            aiColor: "Brown",
            aiBrand: "Fossil",
            aiTags: JSON.stringify(["wallet", "brown", "leather", "fossil"]),
            aiSummary: "AI-assisted scan: Brown leather bifold wallet.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Wallets & Cash",
                color: "Brown",
                brand: "Fossil",
                tags: ["wallet", "leather", "brown"],
                title: "Brown Leather Wallet",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const foundHeadphones = await prisma.foundReport.create({
    data: {
      reportCode: "FND-7741-WHX",
      userId: jordan.id,
      institutionId: northbridge.id,
      campusLocationId: eng.id,
      title: "Black Over-Ear Sony Wireless Headphones",
      category: "Electronics",
      description:
        "Found on a desk in Engineering Innovation Hall lecture room E-204 after afternoon seminar.",
      brand: "Sony",
      model: "WH-1000XM5",
      color: "Black",
      visibleDetails: "Matte black finish inside gray zip carrying case",
      privateVerification:
        "Inside the mesh pocket is a bright neon pink braided short audio cable; Bluetooth name starts with Maya.",
      dateFound: daysAgo(2),
      timeFound: "4:00 PM",
      locationDetails: "Room E-204 third row",
      publicAreaLabel: "Engineering Innovation Hall (East Campus)",
      custodyLocation: "With finder (can drop at Student Union Desk)",
      handoverPreference: "Student Union Info Desk between 10am-4pm",
      canDeliverToSecurity: true,
      status: REPORT_STATUS.MATCHED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Electronics (Black Sony Headphones).",
      aiKeywords: JSON.stringify(["sony", "headphones", "black", "wireless", "case"]),
      images: {
        create: [
          {
            url: "/demo-items/headphones.svg",
            fileName: "found-sony-headphones.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1710,
            aiCategory: "Electronics",
            aiColor: "Black",
            aiBrand: "Sony",
            aiTags: JSON.stringify(["headphones", "sony", "black", "wireless"]),
            aiSummary: "AI-assisted scan: Black over-ear wireless headphones.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Electronics",
                color: "Black",
                brand: "Sony",
                tags: ["headphones", "sony", "wireless"],
                title: "Black Sony Wireless Headphones",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const foundBottle = await prisma.foundReport.create({
    data: {
      reportCode: "FND-6412-BOT",
      userId: jordan.id,
      institutionId: northbridge.id,
      campusLocationId: rec.id,
      title: "Teal Hydro Flask 32oz Insulated Bottle",
      category: "Water Bottles & Gear",
      description:
        "Teal insulated stainless water bottle left by the hydration station near the indoor track.",
      brand: "Hydro Flask",
      color: "Teal",
      visibleDetails: "Two colorful climbing & campus club stickers on side",
      privateVerification:
        "Sticker reads 'Alpine Club 2026' and bottom has initials J.M. in silver marker.",
      dateFound: daysAgo(1),
      timeFound: "11:20 AM",
      publicAreaLabel: "Campus Recreation & Aquatics Center (South Field)",
      custodyLocation: "Rec Center Front Desk Lost & Found Bin",
      handoverPreference: "Pick up at Rec Center Front Desk with staff",
      canDeliverToSecurity: false,
      status: REPORT_STATUS.OPEN,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Water Bottles & Gear (Teal Hydro Flask).",
      aiKeywords: JSON.stringify(["hydro flask", "bottle", "teal", "insulated", "stickers"]),
      images: {
        create: [
          {
            url: "/demo-items/bottle.svg",
            fileName: "teal-hydro-flask.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1390,
            aiCategory: "Water Bottles & Gear",
            aiColor: "Teal",
            aiBrand: "Hydro Flask",
            aiTags: JSON.stringify(["bottle", "hydro flask", "teal", "stickers"]),
            aiSummary: "AI-assisted scan: Teal insulated bottle with decorative stickers.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Water Bottles & Gear",
                color: "Teal",
                brand: "Hydro Flask",
                tags: ["bottle", "teal", "flask"],
                title: "Teal Hydro Flask Bottle",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  await prisma.foundReport.create({
    data: {
      reportCode: "FND-5108-KEY",
      userId: alex.id,
      institutionId: northbridge.id,
      campusLocationId: union.id,
      title: "Dorm Key Set on Violet Key Fob",
      category: "Keys & Access",
      description:
        "Set of two brass keys and one RFID fob attached to a purple rubber key tag found near the Student Union south exit.",
      color: "Purple",
      visibleDetails: "Violet key tag with two brass keys",
      privateVerification:
        "Key fob is labeled Oak Hall 412B on the inside rim and has a small bike lock key.",
      dateFound: hoursAgo(9),
      timeFound: "1:15 PM",
      publicAreaLabel: "Student Union & Dining Commons (Central Plaza)",
      custodyLocation: "Main Campus Security Desk",
      handoverPreference: "Campus Security Desk 24/7 pickup",
      canDeliverToSecurity: true,
      status: REPORT_STATUS.OPEN,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Keys & Access.",
      aiKeywords: JSON.stringify(["keys", "fob", "purple", "violet", "dorm"]),
      images: {
        create: [
          {
            url: "/demo-items/keys.svg",
            fileName: "dorm-keys-violet.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1280,
            aiCategory: "Keys & Access",
            aiColor: "Purple",
            aiBrand: "Unbranded",
            aiTags: JSON.stringify(["keys", "fob", "purple", "brass"]),
            aiSummary: "AI-assisted scan: Key ring with brass keys and purple tag.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Keys & Access",
                color: "Purple",
                tags: ["keys", "fob", "purple"],
                title: "Dorm Key Set",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  const foundBackpackResolved = await prisma.foundReport.create({
    data: {
      reportCode: "FND-1102-BPK",
      userId: alex.id,
      institutionId: northbridge.id,
      campusLocationId: westDorm.id,
      title: "North Face Gray Backpack with Lab Binder",
      category: "Bags & Backpacks",
      description: "Charcoal North Face backpack found by West Residence mailroom bench.",
      brand: "North Face",
      model: "Recon",
      color: "Gray",
      visibleDetails: "Orange paracord pull tab",
      privateVerification: "Organic Chemistry lab notebook inside labeled Samira K.",
      dateFound: daysAgo(7),
      timeFound: "10:15 AM",
      publicAreaLabel: "West Residence Courtyard (West Dorms)",
      custodyLocation: "Returned via Student Union Info Desk",
      handoverPreference: "Student Union Info Desk",
      canDeliverToSecurity: true,
      status: REPORT_STATUS.RESOLVED,
      moderationStatus: MODERATION_STATUS.APPROVED,
      aiSummary: "Intake Agent classified this as Bags & Backpacks.",
      aiKeywords: JSON.stringify(["backpack", "north face", "gray", "orange"]),
      images: {
        create: [
          {
            url: "/demo-items/backpack.svg",
            fileName: "found-backpack.svg",
            mimeType: "image/svg+xml",
            sizeBytes: 1620,
            aiCategory: "Bags & Backpacks",
            aiColor: "Gray",
            aiBrand: "North Face",
            aiTags: JSON.stringify(["backpack", "gray", "north face"]),
            aiSummary: "AI-assisted scan: Charcoal North Face backpack.",
            visualVector: JSON.stringify(
              buildVisualSignatureVector({
                category: "Bags & Backpacks",
                color: "Gray",
                brand: "North Face",
                tags: ["backpack", "bag", "gray"],
                title: "North Face Gray Backpack",
              })
            ),
          },
        ],
      },
    },
    include: { campusLocation: true, images: true, attributes: true },
  });

  // 6. Potential Matches + Verification Questions + Recovery Cases
  const pairs = [
    {
      lost: lostLaptop,
      found: foundLaptop,
      status: MATCH_STATUS.VERIFIED,
      stage: RECOVERY_STAGE.HANDOVER_ARRANGED,
      handoverLocation: "Central Science Library Front Desk",
      handoverTime: "Tomorrow at 2:00 PM",
      ownerConfirmed: false,
      finderConfirmed: false,
    },
    {
      lost: lostWallet,
      found: foundWallet,
      status: MATCH_STATUS.MANUAL_REVIEW,
      stage: RECOVERY_STAGE.VERIFICATION_PENDING,
      handoverLocation: "Main Campus Security Desk",
      handoverTime: null,
      ownerConfirmed: false,
      finderConfirmed: false,
    },
    {
      lost: lostHeadphones,
      found: foundHeadphones,
      status: MATCH_STATUS.PENDING,
      stage: null,
      handoverLocation: null,
      handoverTime: null,
      ownerConfirmed: false,
      finderConfirmed: false,
    },
    {
      lost: lostBackpackResolved,
      found: foundBackpackResolved,
      status: MATCH_STATUS.RECOVERED,
      stage: RECOVERY_STAGE.CASE_CLOSED,
      handoverLocation: "Student Union & Dining Commons",
      handoverTime: "5 days ago at 3:30 PM",
      ownerConfirmed: true,
      finderConfirmed: true,
    },
  ];

  const createdMatches = [];
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i];
    const score = computeWeightedMatch(
      {
        id: pair.lost.id,
        title: pair.lost.title,
        category: pair.lost.category,
        description: pair.lost.description,
        brand: pair.lost.brand,
        model: pair.lost.model,
        color: pair.lost.color,
        distinctiveText: pair.lost.distinctiveMarks,
        date: pair.lost.dateLost,
        latitude: pair.lost.campusLocation.latitude,
        longitude: pair.lost.campusLocation.longitude,
        campusLocationId: pair.lost.campusLocationId,
        campusLocationName: pair.lost.campusLocation.name,
        aiKeywords: pair.lost.aiKeywords,
        images: pair.lost.images,
        attributes: pair.lost.attributes,
      },
      {
        id: pair.found.id,
        title: pair.found.title,
        category: pair.found.category,
        description: pair.found.description,
        brand: pair.found.brand,
        model: pair.found.model,
        color: pair.found.color,
        distinctiveText: pair.found.visibleDetails,
        date: pair.found.dateFound,
        latitude: pair.found.campusLocation.latitude,
        longitude: pair.found.campusLocation.longitude,
        campusLocationId: pair.found.campusLocationId,
        campusLocationName: pair.found.campusLocation.name,
        aiKeywords: pair.found.aiKeywords,
        images: pair.found.images,
        attributes: pair.found.attributes,
      },
      DEFAULT_MATCH_WEIGHTS
    );

    const match = await prisma.potentialMatch.create({
      data: {
        lostReportId: pair.lost.id,
        foundReportId: pair.found.id,
        overallScore: score.overallScore,
        confidenceLabel: score.confidenceLabel,
        imageScore: score.imageScore,
        categoryScore: score.categoryScore,
        colorBrandScore: score.colorBrandScore,
        descriptionScore: score.descriptionScore,
        timeScore: score.timeScore,
        locationScore: score.locationScore,
        distinctiveScore: score.distinctiveScore,
        weightsSnapshot: JSON.stringify(DEFAULT_MATCH_WEIGHTS),
        reasons: JSON.stringify(score.reasons),
        explanationSummary: score.explanationSummary,
        status: pair.status,
      },
    });
    createdMatches.push(match);

    const qs = generateVerificationQuestions({
      category: pair.found.category,
      privateVerification: pair.found.privateVerification,
      visibleDetails: pair.found.visibleDetails,
      locationDetails: pair.found.locationDetails,
      title: pair.found.title,
    });
    await prisma.verificationQuestion.createMany({
      data: qs.map((q, idx) => ({
        matchId: match.id,
        questionText: q.questionText,
        expectedKeywords: JSON.stringify(q.expectedKeywords),
        hint: q.hint,
        orderIndex: idx,
      })),
    });

    if (pair.stage) {
      await prisma.recoveryCase.create({
        data: {
          caseCode: `REC-${2026 + i}-00${i + 1}`,
          matchId: match.id,
          ownerId: pair.lost.userId,
          finderId: pair.found.userId,
          stage: pair.stage,
          handoverLocation: pair.handoverLocation,
          handoverTime: pair.handoverTime,
          ownerConfirmed: pair.ownerConfirmed,
          finderConfirmed: pair.finderConfirmed,
          rating: pair.stage === RECOVERY_STAGE.CASE_CLOSED ? 5 : null,
          feedback:
            pair.stage === RECOVERY_STAGE.CASE_CLOSED
              ? "Fast verification and super smooth pickup at Student Union Info Desk!"
              : null,
        },
      });
    }
  }

  const [laptopMatch, walletMatch, headphonesMatch] = createdMatches;

  // Add verification attempts (1 verified for laptop, 1 manual review for wallet)
  const laptopQs = await prisma.verificationQuestion.findMany({
    where: { matchId: laptopMatch.id },
  });
  await prisma.verificationAttempt.create({
    data: {
      matchId: laptopMatch.id,
      claimantId: maya.id,
      answersJson: JSON.stringify(
        laptopQs.map((q, idx) => ({
          questionId: q.id,
          answer:
            idx === 0
              ? "Orange geometric fox sticker on lower right lid, Mt. Rainier sunrise lock screen, username mayalin"
              : "Central Science Library Floor 3 silent pod 3B",
        }))
      ),
      score: 92,
      outcome: VERIFICATION_OUTCOME.VERIFIED,
      aiEvaluation:
        "Verification Agent matched 4/4 private ownership indicators (92% confidence). Eligible for recovery coordination.",
    },
  });

  const walletQs = await prisma.verificationQuestion.findMany({
    where: { matchId: walletMatch.id },
  });
  await prisma.verificationAttempt.create({
    data: {
      matchId: walletMatch.id,
      claimantId: samira.id,
      answersJson: JSON.stringify(
        walletQs.map((q, idx) => ({
          questionId: q.id,
          answer:
            idx === 0 ? "Has initials S.K. inside and my library card" : "Auditorium terrace steps",
        }))
      ),
      score: 58,
      outcome: VERIFICATION_OUTCOME.NEEDS_MANUAL_REVIEW,
      aiEvaluation:
        "Verification Agent found partial ownership alignment (58%). Escalated to campus staff for manual review without revealing private details.",
    },
  });

  // 7. Conversations & Safe Messages
  const convLaptop = await prisma.conversation.create({
    data: {
      matchId: laptopMatch.id,
      participantOneId: maya.id,
      participantTwoId: alex.id,
      subject: 'Recovery: Space Gray MacBook Pro 14" (M3)',
      messages: {
        create: [
          {
            body: "Verification Agent confirmed Maya's ownership checks (92% confidence). Safe messaging enabled without exposing personal contact details.",
            isSystem: true,
          },
          {
            senderId: alex.id,
            body: "Hi Maya! Glad we matched—I turned your MacBook in at the Central Science Library front desk for safekeeping.",
          },
          {
            senderId: maya.id,
            body: "Thank you so much Alex! That's a huge relief. Would tomorrow at 2:00 PM at the Library Front Desk work for confirming handover?",
          },
          {
            senderId: alex.id,
            body: "Yes, 2:00 PM at the front desk works great. Bring your student ID for the librarian log!",
          },
        ],
      },
    },
  });

  await prisma.conversation.create({
    data: {
      matchId: headphonesMatch.id,
      participantOneId: maya.id,
      participantTwoId: jordan.id,
      subject: "Inquiry: Sony WH-1000XM5 Headphones",
      messages: {
        create: [
          {
            body: "Potential match identified (AI-assisted). Please complete ownership verification before arranging handover.",
            isSystem: true,
          },
          {
            senderId: maya.id,
            body: "Hi! I saw the headphones found in E-204—I'm about to submit my verification answers now.",
          },
        ],
      },
    },
  });

  // 8. Notifications
  await prisma.notification.createMany({
    data: [
      {
        userId: maya.id,
        type: NOTIFICATION_TYPE.VERIFICATION_RESULT,
        title: 'Ownership verified for MacBook Pro 14"',
        message:
          "Verification Agent confirmed your answers (92%). Coordinate handover with Alex at Central Science Library.",
        linkUrl: `/recovery`,
        isRead: false,
        dedupeKey: `seed-maya-ver-${laptopMatch.id}`,
      },
      {
        userId: maya.id,
        type: NOTIFICATION_TYPE.POTENTIAL_MATCH,
        title: "Strong match found for Sony WH-1000XM5",
        message: "Matching Agent found an 88% AI-assisted match in Engineering Innovation Hall.",
        linkUrl: `/matches`,
        isRead: false,
        dedupeKey: `seed-maya-hp-${headphonesMatch.id}`,
      },
      {
        userId: maya.id,
        type: NOTIFICATION_TYPE.MESSAGE,
        title: "New safe message from Alex Rivera",
        message: "Yes, 2:00 PM at the front desk works great. Bring your student ID...",
        linkUrl: `/messages?c=${convLaptop.id}`,
        isRead: false,
        dedupeKey: `seed-maya-msg-1`,
      },
      {
        userId: alex.id,
        type: NOTIFICATION_TYPE.RECOVERY_UPDATE,
        title: "Handover scheduled for MacBook Pro",
        message:
          "Maya scheduled pickup at Central Science Library Front Desk for tomorrow at 2:00 PM.",
        linkUrl: `/recovery`,
        isRead: false,
        dedupeKey: `seed-alex-rec-1`,
      },
      {
        userId: admin.id,
        type: NOTIFICATION_TYPE.ADMIN_REVIEW,
        title: "Manual ownership review requested",
        message: "Wallet claim by Samira Khan scored 58% and needs campus staff review.",
        linkUrl: `/admin`,
        isRead: false,
        dedupeKey: `seed-admin-rev-1`,
      },
    ],
  });

  // 9. Report Flag (for Admin Safety queue)
  await prisma.reportFlag.create({
    data: {
      reporterId: jordan.id,
      foundReportId: foundBottle.id,
      reason: "Duplicate location check",
      details: "Rec Center bin might also contain another similar bottle from Tuesday.",
      status: FLAG_STATUS.OPEN,
    },
  });

  // 10. Agentic Audit Logs
  const agentEvents = [
    {
      actorId: maya.id,
      agentName: AGENT_NAMES.INTAKE,
      action: "REPORT_CLASSIFIED",
      entityType: "LostReport",
      entityId: lostLaptop.id,
      summary: "Intake Agent classified LST-4821-MBP as Electronics (Apple MacBook Pro 14 M3).",
    },
    {
      actorId: maya.id,
      agentName: AGENT_NAMES.IMAGE,
      action: "IMAGE_ANALYZED",
      entityType: "LostReport",
      entityId: lostLaptop.id,
      summary:
        "Image Intelligence Agent extracted tags [laptop, macbook, space gray, sticker] from uploaded visual.",
    },
    {
      actorId: alex.id,
      agentName: AGENT_NAMES.MATCHING,
      action: "MATCH_IDENTIFIED",
      entityType: "PotentialMatch",
      entityId: laptopMatch.id,
      summary:
        "Matching Agent linked LST-4821-MBP with FND-9012-MBP (AI-assisted confidence 90%+).",
    },
    {
      actorId: maya.id,
      agentName: AGENT_NAMES.VERIFICATION,
      action: "OWNERSHIP_VERIFIED",
      entityType: "PotentialMatch",
      entityId: laptopMatch.id,
      summary: "Verification Agent evaluated 2 private questions for Maya Lin: VERIFIED (92%).",
    },
    {
      actorId: maya.id,
      agentName: AGENT_NAMES.NOTIFICATION,
      action: "NOTIFICATION_DISPATCHED",
      entityType: "PotentialMatch",
      entityId: laptopMatch.id,
      summary: "Notification Agent alerted Maya Lin and Alex Rivera via in-app & simulated push.",
    },
    {
      actorId: alex.id,
      agentName: AGENT_NAMES.RECOVERY,
      action: "HANDOVER_ARRANGED",
      entityType: "PotentialMatch",
      entityId: laptopMatch.id,
      summary: "Recovery Coordinator Agent suggested Safe Hub: Central Science Library Front Desk.",
    },
    {
      actorId: samira.id,
      agentName: AGENT_NAMES.SAFETY,
      action: "ESCALATED_TO_STAFF",
      entityType: "PotentialMatch",
      entityId: walletMatch.id,
      summary:
        "Trust & Safety Agent escalated uncertain wallet claim (58%) to Campus Staff without leaking private answers.",
    },
  ];

  for (const ev of agentEvents) {
    await prisma.auditLog.create({ data: ev });
  }
}
