import Header from "@/components/Header";
import HeroSection from "@/components/HeroSection";
import AboutHouseHub from "@/components/About";
import FeatureVisual from "@/components/Features";
import TestimonialSection from "@/components/Testimony";
import Footer from "@/components/Footer";

export default function HomePage() {
  return (
    <>
      <Header />
      <HeroSection />
      <AboutHouseHub />
      <FeatureVisual />
      <TestimonialSection />
      <Footer />
    </>
  );
}