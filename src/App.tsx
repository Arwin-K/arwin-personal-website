import { Desktop } from "./os/Desktop";
import { PhoneOS } from "./os/PhoneOS";
import { useIsMobile } from "./os/useIsMobile";
import { WallpaperProvider } from "./os/WallpaperContext";
import { ThemeProvider } from "./os/ThemeContext";
import { CudaResearchPage } from "./apps/CudaResearchPage";
import { GatewayResearchPage } from "./apps/GatewayResearchPage";

export default function App() {
  const isMobile = useIsMobile();
  const pathname = window.location.pathname.replace(/\/$/, "") || "/";

  if (pathname === "/cuda-optimization-softmax") {
    return <CudaResearchPage />;
  }

  if (pathname === "/open-model-gateway") {
    return <GatewayResearchPage />;
  }

  return (
    <ThemeProvider>
      <WallpaperProvider mode={isMobile ? "phone" : "desktop"}>
        {isMobile ? <PhoneOS /> : <Desktop />}
      </WallpaperProvider>
    </ThemeProvider>
  );
}
