import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'US2TH CMS | Content Studio',
  description: 'ระบบจัดการดีล บทความ และคำขอฝากหาของสำหรับทีมงาน US2TH',
  robots: {
    index: false,
    follow: false,
  },
};

export default function CmsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
