import { BookOpen, BriefcaseBusiness, CalendarDays, MessagesSquare, Users } from "lucide-react";

export const campusLinks = [
  { href: "/groups", label: "Groups", icon: Users, color: "text-brand", description: "Find student groups or start your own." },
  { href: "/forums", label: "Forums", icon: MessagesSquare, color: "text-campus-teal", description: "Ask a question or join a discussion." },
  { href: "/events", label: "Events", icon: CalendarDays, color: "text-campus-coral", description: "See what's happening on campus." },
  { href: "/internships", label: "Internships", icon: BriefcaseBusiness, color: "text-brand", description: "Browse internship opportunities." },
  { href: "/resources", label: "Resources", icon: BookOpen, color: "text-campus-teal", description: "Find and share study materials." },
];