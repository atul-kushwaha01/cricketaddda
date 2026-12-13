import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  console.log("🏏 Seeding cricket tournament data...\n");

  // Find the admin user
  const adminUser = await prisma.user.findUnique({
    where: { email: process.env.ADMIN_EMAIL || "" },
  });

  if (!adminUser) {
    console.error("❌ ADMIN_EMAIL user not found. Set ADMIN_EMAIL to an existing administrator account before seeding.");
    process.exit(1);
  }

  console.log(`✅ Found admin user: ${adminUser.name} (${adminUser.email})\n`);

  // ─── Tournament 1: Premier League Season 5 (ONGOING, T20) ────────
  const t1 = await prisma.tournament.create({
    data: {
      name: "Premier League Season 5",
      format: "T20",
      overs: 20,
      startDate: new Date("2026-03-10"),
      endDate: new Date("2026-04-20"),
      venue: "Kanpur Sports Complex",
      status: "ONGOING",
      createdById: adminUser.id,
    },
  });
  console.log(`🏆 Created tournament: ${t1.name}`);

  // Teams for T1
  const t1Teams = await Promise.all([
    prisma.team.create({ data: { name: "Royal Strikers", city: "Kanpur", tournamentId: t1.id } }),
    prisma.team.create({ data: { name: "Thunder Kings", city: "Lucknow", tournamentId: t1.id } }),
    prisma.team.create({ data: { name: "Phoenix Warriors", city: "Varanasi", tournamentId: t1.id } }),
    prisma.team.create({ data: { name: "Diamond Eagles", city: "Allahabad", tournamentId: t1.id } }),
  ]);
  console.log(`   👥 Created ${t1Teams.length} teams`);

  // Players for each team in T1
  const playerRoles = ["BATSMAN", "BOWLER", "ALL_ROUNDER", "WICKET_KEEPER"] as const;
  const t1PlayerNames: Record<string, string[]> = {
    "Royal Strikers": [
      "Arjun Sharma", "Vikram Singh", "Rohit Patel", "Amit Kumar",
      "Suresh Yadav", "Karan Mishra", "Deepak Verma", "Rahul Gupta",
      "Nitin Tiwari", "Manoj Dubey", "Aakash Srivastava"
    ],
    "Thunder Kings": [
      "Prashant Chauhan", "Rajesh Pandey", "Mohit Awasthi", "Gaurav Tripathi",
      "Sanjay Dixit", "Ankit Bajpai", "Vinay Saxena", "Harsh Agarwal",
      "Ravi Shukla", "Pankaj Rastogi", "Naveen Joshi"
    ],
    "Phoenix Warriors": [
      "Siddharth Mishra", "Ayush Pathak", "Vivek Chaturvedi", "Ashish Nigam",
      "Manish Dwivedi", "Piyush Soni", "Tarun Upadhyay", "Ritesh Kulkarni",
      "Varun Pandey", "Lokesh Rana", "Sumit Katiyar"
    ],
    "Diamond Eagles": [
      "Ankur Khanna", "Devendra Malik", "Sachin Rathore", "Tushar Mehta",
      "Kunal Bhatt", "Prakash Nair", "Jatin Kapoor", "Rohan Tandon",
      "Abhishek Chauhan", "Yash Goyal", "Aman Jaiswal"
    ],
  };

  const allT1Players: Record<string, { id: string; name: string }[]> = {};

  for (const team of t1Teams) {
    const names = t1PlayerNames[team.name] || [];
    const players = await Promise.all(
      names.map((name, i) =>
        prisma.player.create({
          data: {
            name,
            role: playerRoles[i % playerRoles.length],
            jerseyNo: i + 1,
            teamId: team.id,
          },
        })
      )
    );
    allT1Players[team.name] = players;
  }
  console.log(`   🧑 Created players for all teams`);

  // Matches for T1 (round-robin, some completed with scores)
  const t1Matches = [];

  // Match 1: Royal Strikers vs Thunder Kings (COMPLETED)
  const m1 = await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[0].id,
      teamBId: t1Teams[1].id,
      date: new Date("2026-03-12T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "COMPLETED",
      tossWinner: t1Teams[0].id,
      tossDecision: "BAT",
      result: "Royal Strikers won by 25 runs",
    },
  });
  t1Matches.push(m1);

  // Create innings for completed match 1
  const m1inn1 = await prisma.inning.create({
    data: {
      matchId: m1.id,
      inningNumber: 1,
      battingTeamId: t1Teams[0].id,
      bowlingTeamId: t1Teams[1].id,
      totalRuns: 178,
      totalWickets: 6,
      totalOvers: 20.0,
    },
  });
  const m1inn2 = await prisma.inning.create({
    data: {
      matchId: m1.id,
      inningNumber: 2,
      battingTeamId: t1Teams[1].id,
      bowlingTeamId: t1Teams[0].id,
      totalRuns: 153,
      totalWickets: 8,
      totalOvers: 20.0,
    },
  });

  // Add some ball events for realism (top scorers etc.)
  const rsPlayers = allT1Players["Royal Strikers"];
  const tkPlayers = allT1Players["Thunder Kings"];

  // Simulated ball events for inning 1 (Royal Strikers batting)
  const inning1Events = [
    { over: 0, ball: 1, batsman: rsPlayers[0], bowler: tkPlayers[2], runs: 4 },
    { over: 0, ball: 2, batsman: rsPlayers[0], bowler: tkPlayers[2], runs: 1 },
    { over: 0, ball: 3, batsman: rsPlayers[1], bowler: tkPlayers[2], runs: 0 },
    { over: 0, ball: 4, batsman: rsPlayers[1], bowler: tkPlayers[2], runs: 6 },
    { over: 0, ball: 5, batsman: rsPlayers[1], bowler: tkPlayers[2], runs: 2 },
    { over: 0, ball: 6, batsman: rsPlayers[1], bowler: tkPlayers[2], runs: 1 },
    { over: 1, ball: 1, batsman: rsPlayers[0], bowler: tkPlayers[3], runs: 4 },
    { over: 1, ball: 2, batsman: rsPlayers[0], bowler: tkPlayers[3], runs: 0 },
    { over: 1, ball: 3, batsman: rsPlayers[0], bowler: tkPlayers[3], runs: 2 },
    { over: 1, ball: 4, batsman: rsPlayers[0], bowler: tkPlayers[3], runs: 6 },
    { over: 1, ball: 5, batsman: rsPlayers[0], bowler: tkPlayers[3], runs: 1 },
    { over: 1, ball: 6, batsman: rsPlayers[1], bowler: tkPlayers[3], runs: 4 },
  ];

  for (const evt of inning1Events) {
    await prisma.ballEvent.create({
      data: {
        inningId: m1inn1.id,
        overNumber: evt.over,
        ballNumber: evt.ball,
        batsmanId: evt.batsman.id,
        bowlerId: evt.bowler.id,
        runsScored: evt.runs,
      },
    });
  }

  // Match 2: Phoenix Warriors vs Diamond Eagles (COMPLETED)
  const m2 = await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[2].id,
      teamBId: t1Teams[3].id,
      date: new Date("2026-03-14T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "COMPLETED",
      tossWinner: t1Teams[3].id,
      tossDecision: "BOWL",
      result: "Diamond Eagles won by 4 wickets",
    },
  });
  t1Matches.push(m2);

  await prisma.inning.create({
    data: {
      matchId: m2.id,
      inningNumber: 1,
      battingTeamId: t1Teams[2].id,
      bowlingTeamId: t1Teams[3].id,
      totalRuns: 156,
      totalWickets: 9,
      totalOvers: 20.0,
    },
  });
  await prisma.inning.create({
    data: {
      matchId: m2.id,
      inningNumber: 2,
      battingTeamId: t1Teams[3].id,
      bowlingTeamId: t1Teams[2].id,
      totalRuns: 159,
      totalWickets: 6,
      totalOvers: 19.2,
    },
  });

  // Match 3: Royal Strikers vs Phoenix Warriors (COMPLETED)
  const m3 = await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[0].id,
      teamBId: t1Teams[2].id,
      date: new Date("2026-03-18T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "COMPLETED",
      tossWinner: t1Teams[0].id,
      tossDecision: "BAT",
      result: "Royal Strikers won by 32 runs",
    },
  });
  t1Matches.push(m3);

  await prisma.inning.create({
    data: {
      matchId: m3.id,
      inningNumber: 1,
      battingTeamId: t1Teams[0].id,
      bowlingTeamId: t1Teams[2].id,
      totalRuns: 192,
      totalWickets: 5,
      totalOvers: 20.0,
    },
  });
  await prisma.inning.create({
    data: {
      matchId: m3.id,
      inningNumber: 2,
      battingTeamId: t1Teams[2].id,
      bowlingTeamId: t1Teams[0].id,
      totalRuns: 160,
      totalWickets: 8,
      totalOvers: 20.0,
    },
  });

  // Match 4: Thunder Kings vs Diamond Eagles (SCHEDULED)
  await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[1].id,
      teamBId: t1Teams[3].id,
      date: new Date("2026-05-12T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "SCHEDULED",
    },
  });

  // Match 5: Royal Strikers vs Diamond Eagles (SCHEDULED)
  await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[0].id,
      teamBId: t1Teams[3].id,
      date: new Date("2026-05-15T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "SCHEDULED",
    },
  });

  // Match 6: Thunder Kings vs Phoenix Warriors (SCHEDULED)
  await prisma.match.create({
    data: {
      tournamentId: t1.id,
      teamAId: t1Teams[1].id,
      teamBId: t1Teams[2].id,
      date: new Date("2026-05-18T14:00:00"),
      venue: "Kanpur Sports Complex",
      status: "SCHEDULED",
    },
  });

  console.log(`   ⚔️  Created 6 matches (3 completed, 3 scheduled)`);

  // ─── Tournament 2: Corporate Cup 2026 (UPCOMING, ODI) ────────────
  const t2 = await prisma.tournament.create({
    data: {
      name: "Corporate Cup 2026",
      format: "ODI",
      overs: 50,
      startDate: new Date("2026-06-01"),
      endDate: new Date("2026-07-15"),
      venue: "Green Park Stadium",
      status: "UPCOMING",
      createdById: adminUser.id,
    },
  });
  console.log(`\n🏆 Created tournament: ${t2.name}`);

  const t2Teams = await Promise.all([
    prisma.team.create({ data: { name: "Tech Titans", city: "Noida", tournamentId: t2.id } }),
    prisma.team.create({ data: { name: "Finance Falcons", city: "Gurugram", tournamentId: t2.id } }),
    prisma.team.create({ data: { name: "Marketing Mavericks", city: "Delhi", tournamentId: t2.id } }),
  ]);
  console.log(`   👥 Created ${t2Teams.length} teams`);

  const t2PlayerNames: Record<string, string[]> = {
    "Tech Titans": [
      "Aditya Raj", "Prateek Sharma", "Nikhil Verma", "Shivam Gupta",
      "Akash Choudhary", "Dhruv Patel", "Kartik Iyer", "Shreyas Naik",
      "Aryan Kapoor", "Utkarsh Jha", "Sameer Reddy"
    ],
    "Finance Falcons": [
      "Raghav Malhotra", "Ishaan Bhatia", "Vaibhav Taneja", "Mohak Garg",
      "Pranav Luthra", "Naman Sethi", "Hardik Vora", "Ojas Khandelwal",
      "Chirag Bansal", "Lakshay Arora", "Parth Aggarwal"
    ],
    "Marketing Mavericks": [
      "Yuvraj Chauhan", "Aarav Mehra", "Kabir Singhania", "Rehan Khan",
      "Ishan Dubey", "Tejas Bhardwaj", "Krish Oberoi", "Arnav Deshpande",
      "Rudra Saxena", "Vihaan Pillai", "Aditya Mohan"
    ],
  };

  for (const team of t2Teams) {
    const names = t2PlayerNames[team.name] || [];
    await Promise.all(
      names.map((name, i) =>
        prisma.player.create({
          data: {
            name,
            role: playerRoles[i % playerRoles.length],
            jerseyNo: i + 1,
            teamId: team.id,
          },
        })
      )
    );
  }
  console.log(`   🧑 Created players for all teams`);

  // ─── Tournament 3: Weekend Warriors League (COMPLETED, T20) ──────
  const t3 = await prisma.tournament.create({
    data: {
      name: "Weekend Warriors League",
      format: "T20",
      overs: 20,
      startDate: new Date("2026-01-10"),
      endDate: new Date("2026-02-28"),
      venue: "City Cricket Ground",
      status: "COMPLETED",
      createdById: adminUser.id,
    },
  });
  console.log(`\n🏆 Created tournament: ${t3.name}`);

  const t3Teams = await Promise.all([
    prisma.team.create({ data: { name: "Sunday Smashers", city: "Kanpur", tournamentId: t3.id } }),
    prisma.team.create({ data: { name: "Weekend Warriors", city: "Lucknow", tournamentId: t3.id } }),
    prisma.team.create({ data: { name: "Saturday Stars", city: "Agra", tournamentId: t3.id } }),
    prisma.team.create({ data: { name: "Holiday Hitters", city: "Jaipur", tournamentId: t3.id } }),
  ]);
  console.log(`   👥 Created ${t3Teams.length} teams`);

  const t3PlayerNames: Record<string, string[]> = {
    "Sunday Smashers": [
      "Raju Prasad", "Mukesh Pal", "Ajay Thakur", "Brijesh Rao",
      "Dinesh Chahar", "Gopal Sharma", "Hemant Rawat", "Ishwar Negi",
      "Jagdish Bhatt", "Kamal Pandey", "Lalit Joshi"
    ],
    "Weekend Warriors": [
      "Mohan Das", "Naresh Tyagi", "Om Prakash", "Pramod Singh",
      "Quasar Ali", "Ramesh Maurya", "Santosh Bind", "Trilok Nath",
      "Umesh Pal", "Vijay Sharma", "Wasim Ansari"
    ],
    "Saturday Stars": [
      "Xander Gill", "Yogesh Kumar", "Zaid Khan", "Abdul Rahman",
      "Balram Singh", "Chandan Mishra", "Daya Shankar", "Ehsan Qureshi",
      "Farhan Ahmed", "Govind Puri", "Himanshu Rawat"
    ],
    "Holiday Hitters": [
      "Inder Jeet", "Jai Prakash", "Keshav Reddy", "Lakhan Pal",
      "Manav Gupta", "Navneet Sahu", "Onkar Singh", "Prem Chand",
      "Qasim Mirza", "Rajendra Yadav", "Sunil Kashyap"
    ],
  };

  for (const team of t3Teams) {
    const names = t3PlayerNames[team.name] || [];
    await Promise.all(
      names.map((name, i) =>
        prisma.player.create({
          data: {
            name,
            role: playerRoles[i % playerRoles.length],
            jerseyNo: i + 1,
            teamId: team.id,
          },
        })
      )
    );
  }
  console.log(`   🧑 Created players for all teams`);

  // Matches for T3 (all completed)
  const t3MatchData = [
    { a: 0, b: 1, date: "2026-01-12", result: "Sunday Smashers won by 18 runs", scores: [[165, 7, 20], [147, 10, 19.3]] },
    { a: 2, b: 3, date: "2026-01-14", result: "Holiday Hitters won by 5 wickets", scores: [[143, 8, 20], [146, 5, 18.4]] },
    { a: 0, b: 2, date: "2026-01-18", result: "Saturday Stars won by 3 wickets", scores: [[155, 6, 20], [158, 7, 19.5]] },
    { a: 1, b: 3, date: "2026-01-20", result: "Weekend Warriors won by 12 runs", scores: [[171, 5, 20], [159, 9, 20]] },
    { a: 0, b: 3, date: "2026-01-25", result: "Sunday Smashers won by 28 runs", scores: [[189, 4, 20], [161, 10, 18.2]] },
    { a: 1, b: 2, date: "2026-01-28", result: "Weekend Warriors won by 6 wickets", scores: [[138, 9, 20], [142, 4, 17.1]] },
  ];

  for (const md of t3MatchData) {
    const match = await prisma.match.create({
      data: {
        tournamentId: t3.id,
        teamAId: t3Teams[md.a].id,
        teamBId: t3Teams[md.b].id,
        date: new Date(md.date + "T10:00:00"),
        venue: "City Cricket Ground",
        status: "COMPLETED",
        tossWinner: t3Teams[md.a].id,
        tossDecision: "BAT",
        result: md.result,
      },
    });

    await prisma.inning.create({
      data: {
        matchId: match.id,
        inningNumber: 1,
        battingTeamId: t3Teams[md.a].id,
        bowlingTeamId: t3Teams[md.b].id,
        totalRuns: md.scores[0][0],
        totalWickets: md.scores[0][1],
        totalOvers: md.scores[0][2],
      },
    });
    await prisma.inning.create({
      data: {
        matchId: match.id,
        inningNumber: 2,
        battingTeamId: t3Teams[md.b].id,
        bowlingTeamId: t3Teams[md.a].id,
        totalRuns: md.scores[1][0],
        totalWickets: md.scores[1][1],
        totalOvers: md.scores[1][2],
      },
    });
  }
  console.log(`   ⚔️  Created 6 completed matches`);

  console.log("\n✅ Seeding complete! Created:");
  console.log("   - 3 Tournaments (1 ONGOING, 1 UPCOMING, 1 COMPLETED)");
  console.log("   - 11 Teams with 11 players each (121 total players)");
  console.log("   - 12 Matches with innings data");
}

main()
  .catch((e) => {
    console.error("Seed error:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
