import { landingMetadata, LandingAt } from '../landing/landing';

export const generateMetadata = () => landingMetadata('en');

export default function LandingPage() {
  return <LandingAt language="en" />;
}
