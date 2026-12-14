"use client";

import dynamic from "next/dynamic";
import type { Project, Review } from "@/types/project";

const Navbar         = dynamic(() => import("@/components/Navbar"));
const HeroSection    = dynamic(() => import("@/components/sections/HeroSection"));
const WorkSection    = dynamic(() => import("@/components/sections/WorkSection"));
const AboutSection   = dynamic(() => import("@/components/sections/AboutSection"));
const ValueSection   = dynamic(() => import("@/components/sections/ValueSection"));
const ReviewSection  = dynamic(() => import("@/components/sections/ReviewSection"));
const ContactSection = dynamic(() => import("@/components/sections/ContactSection"));
const Footer         = dynamic(() => import("@/components/Footer"));
const Galaxy         = dynamic(() => import("@/components/Galaxy"));

interface Props {
  projects: Project[];
  reviews: Review[];
  isLoading?: boolean;
}

export default function PageSections({ projects, reviews, isLoading = false }: Props) {
  return (
    <div className="relative min-h-screen bg-background">
      <div aria-hidden="true" className="pointer-events-none fixed inset-0" style={{ zIndex: 5 }}>
        <Galaxy />
      </div>
      <div className="relative" style={{ zIndex: 10 }}>
        <Navbar />
        <main className="[&>*]:bg-transparent">
          <HeroSection />
          <WorkSection projects={projects} isLoading={isLoading} />
          <AboutSection />
          <ValueSection />
          <ReviewSection reviews={reviews} />
          <ContactSection />
        </main>
        <Footer />
      </div>
    </div>
  );
}