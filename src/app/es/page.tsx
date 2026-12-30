import { landingMetadata, LandingAt } from '../landing/landing';

export const generateMetadata = () => landingMetadata('es');

export default function LandingPage() {
  return <LandingAt language="es" />;
}
