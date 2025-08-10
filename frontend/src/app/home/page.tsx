"use client";
import { jwtDecode } from "jwt-decode";
import { useEffect, useState } from "react";
import Sidebar from "@/components/Sidebar";
import {
  reviewService,
  type GetDueReviewsResponse,
} from "@/services/unifiedReviewService";
import { UIReviewAtom, convertToUIAtom } from "@/utils/unifiedReviewUtils";
import { noteService, type Note } from "@/services/noteService";
import { atomService } from "@/services/atomService";
import { formatRelativeTime } from "@/utils/timezone";
import { getCurrentUserId } from "@/utils/auth";
// components/home/page.tsx - THÊM vào imports
import { UpgradePopup } from "@/components/notes/UpgradePopup";
import { useAuthorization } from "@/hooks/useAuthorization";
//import { useUserContext } from '@/contexts/UserContext'

// Import home page components
import WelcomeSection from "@/components/home/WelcomeSection";
import StatsGrid from "@/components/home/StatsGrid";
import TodayReviewSection from "@/components/home/TodayReviewSection";
import RecentNotesSection from "@/components/home/RecentNotesSection";
import QuickActionsSection from "@/components/home/QuickActionsSection";
import LearningActivitySection from "@/components/home/LearningActivitySection";
import LearningInsightsSection from "@/components/home/LearningInsightsSection";
import NotificationTester from '@/components/notifications/NotificationTester'

interface JwtPayload {
  email: string;
  firstname?: string;
  lastname?: string;
}

export default function Dashboard() {
  const [userName, setUserName] = useState("");
  const [todayReviewAtoms, setTodayReviewAtoms] = useState<UIReviewAtom[]>([]);
  const [isLoadingReviews, setIsLoadingReviews] = useState(true);
  const [reviewError, setReviewError] = useState<string | null>(null);
  const [reviewMetadata, setReviewMetadata] =
    useState<GetDueReviewsResponse | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [recentNotes, setRecentNotes] = useState<
    {
      id: string;
      title: string;
      atoms: number;
      created: string;
    }[]
  >([]);
  const [totalNotesCount, setTotalNotesCount] = useState(0);
  const [totalAtomsCount, setTotalAtomsCount] = useState(0);
  const { authState } = useAuthorization();
  const [showGlobalUpgradePopup, setShowGlobalUpgradePopup] = useState(false);

  // Fetch review data on component mount
  useEffect(() => {
    const fetchReviewData = async () => {
      try {
        setIsLoadingReviews(true);
        setReviewError(null);

        // Get the current user ID
        const userId = getCurrentUserId();

        // Get today's review atoms (read-only, no session creation), limited to 15 atoms for daily session
        const metadata = await reviewService.getTodayReviewAtoms(userId, 15);

        if (metadata) {
          setReviewMetadata(metadata);
          const uiAtoms = metadata.dueAtoms.map(convertToUIAtom);
          setTodayReviewAtoms(uiAtoms);
        } else {
          setTodayReviewAtoms([]);
        }
      } catch (error) {
        console.error("Error fetching review data:", error);
        setReviewError("Failed to load review data");
        setTodayReviewAtoms([]);
      } finally {
        setIsLoadingReviews(false);
      }
    };

    fetchReviewData();
  }, []);

  // Get user name from JWT token
  useEffect(() => {
    try {
      const token = localStorage.getItem("token");
      console.log("Token in localStorage:", token);

      if (token) {
        const decoded = jwtDecode<JwtPayload>(token);
        console.log("Decoded token:", decoded);

        const firstName = decoded.firstname ?? "";
        const lastName = decoded.lastname ?? "";
        const fullName = `${firstName} ${lastName}`.trim();

        setUserName(fullName);

        console.log("Set userName:", firstName);
      }
    } catch (error) {
      console.error("Failed to decode token:", error);
    }
  }, []);

    useEffect(() => {
    const fetchRecentNotes = async () => {
      try {
        const userId = getCurrentUserId()
        const notes: Note[] = await noteService.getRecentNotesByUser(userId, 3)

        // Get atom counts from statistics API for each note
        const notesWithAtomCounts = await Promise.all(
          notes.map(async (n) => {
            try {
              // Get note statistics to get actual atom count
              const stats = await noteService.getNoteStatistics(n.id);
              const actualAtomCount = stats?.totalAtoms || n.atomCount || 0;

              // Handle case where updatedAt is undefined
              const timeToUse = n.updatedAt || n.createdAt;

              return {
                id: n.id,
                title: n.title,
                atoms: actualAtomCount,
                created: formatRelativeTime(timeToUse)
              }
                        } catch {
                // Fallback to original atomCount
                const atomCount = n.atomCount ?? 0;
                const timeToUse = n.updatedAt || n.createdAt;

                return {
                  id: n.id,
                  title: n.title,
                  atoms: atomCount,
                  created: formatRelativeTime(timeToUse)
                }
              }
            })
          )

          setRecentNotes(notesWithAtomCounts)
                } catch {
          setRecentNotes([])
        }
      }
      fetchRecentNotes()
    }, [])

  // Fetch total notes count
  useEffect(() => {
    const fetchTotalNotesCount = async () => {
      try {
        const allNotes = await noteService.getAllNotes();
        setTotalNotesCount(allNotes.length);
      } catch (error) {
        console.error("Error fetching total notes count:", error);
        setTotalNotesCount(0);
      }
    };

    fetchTotalNotesCount();
  }, []);

  // Fetch total atoms count
  useEffect(() => {
    const fetchTotalAtomsCount = async () => {
      try {
        const allAtoms = await atomService.getAllAtomsByUser();
        setTotalAtomsCount(allAtoms.length);
      } catch (error) {
        console.error("Error fetching total atoms count:", error);
        setTotalAtomsCount(0);
      }
    };

    fetchTotalAtomsCount();
  }, []);

  const stats = {
    knowledgeHealth: 88,
    totalAtoms: totalAtomsCount,
    reviewStreak: 12,
    totalNotes: totalNotesCount,
  };

  return (
    <div className="min-h-screen bg-[var(--background)] text-[var(--foreground)]">
      {/* Fixed Notion-style Sidebar */}
      <Sidebar
        sidebarCollapsed={sidebarCollapsed}
        setSidebarCollapsed={setSidebarCollapsed}
      />

      {/* Main Content with left margin to account for fixed sidebar */}
      <main
        className={`${
          sidebarCollapsed ? "ml-20" : "ml-64"
        } p-6 bg-[var(--background-secondary)] min-h-screen transition-all duration-300 ease-in-out`}
      >
        <div className="max-w-7xl mx-auto">
          {/* Welcome Section */}
          <WelcomeSection
            userName={userName}
            isLoadingReviews={isLoadingReviews}
            reviewError={reviewError}
          />

          {/* Stats Grid */}
          <StatsGrid stats={stats} />

          {/* Main Content Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Today's Review Atoms */}
            <TodayReviewSection
              isLoadingReviews={isLoadingReviews}
              reviewError={reviewError}
              todayReviewAtoms={todayReviewAtoms}
              reviewMetadata={reviewMetadata}
            />

            {/* Sidebar Content */}
            <div className="space-y-6">
              <RecentNotesSection recentNotes={recentNotes} />
              <QuickActionsSection />
            </div>
          </div>

          {/* Learning Activity Section */}
          <LearningActivitySection />

          {/* Learning Insights */}
          <LearningInsightsSection />

          {/* Notification Tester - TEMPORARY */}
          <div className="mt-8">
            <NotificationTester />
          </div>
        </div>
      </main>

      <UpgradePopup
        isOpen={showGlobalUpgradePopup}
        onClose={() => setShowGlobalUpgradePopup(false)}
        limits={authState?.limits}
      />
    </div>
  );
}
