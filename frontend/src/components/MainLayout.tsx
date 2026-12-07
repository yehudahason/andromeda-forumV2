import Header from "./Header";
import Footer from "./Footer";
import { Outlet } from "react-router-dom";

export default function MainLayout() {
  return (
    <div className="flex min-h-screen flex-col ">
      <Header />

      <main className="bg-primary">
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
