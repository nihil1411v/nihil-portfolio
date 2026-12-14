import { Suspense } from "react";
import { fetchProjectsServer, fetchReviewsServer } from "@/lib/server-api";
import { placeholderProjects, placeholderReviews } from "@/data/placeholder";
import PageSections from "@/components/PageSections";

// Serve a cached page and refresh it in the background at most once a minute
export const revalidate = 60;

// Fetches data and renders when ready; until then the Suspense fallback shows.
async function PageContent() {
  const [projects, reviews] = await Promise.all([
    fetchProjectsServer().catch(() => placeholderProjects),
    fetchReviewsServer().catch(() => placeholderReviews),
  ]);
  return <PageSections projects={projects} reviews={reviews} />;
}

export default function Home() {
  return (
    <Suspense
      fallback={
        // Show skeleton immediately on slow revalidate=0 fetches
        <PageSections
          projects={placeholderProjects}
          reviews={placeholderReviews}
          isLoading={true}
        />
      }
    >
      <PageContent />
    </Suspense>
  );
}