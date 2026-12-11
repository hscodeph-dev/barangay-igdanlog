import '@/styles/public-layout.css';
import {PublicHeader} from '@/components/layout/public-header';
import {PublicFooter} from '@/components/layout/public-footer';
export default function PublicLayout({children}:{children:React.ReactNode}){return <><a className="ig-skip" href="#main-content">Skip to content</a><PublicHeader/><main id="main-content">{children}</main><PublicFooter/></>}
