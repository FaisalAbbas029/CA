import { Link } from 'react-router-dom';
import { Clock, ExternalLink, Mail, MapPin, Phone } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { BrandLogo } from './BrandLogo';

export function Footer() {
  const { settings } = useAuth();
  const brand = settings?.brand;
  const siteName = brand?.siteName || 'CHAUDHAR AZHAR UNIPESSOAL LDA';

  return (
    <footer className="bg-[#111111] text-white border-t border-[#C9A227]/25">
      <div className="mx-auto max-w-[1440px] px-4 py-12 sm:px-6 sm:py-14 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4 lg:gap-10">
          <div className="space-y-4">
            <Link to="/" className="inline-flex">
              <BrandLogo tone="dark" size="md" showWordmark={false} />
            </Link>
            <p className="text-sm font-extrabold tracking-[0.04em] text-white">
              {siteName}
            </p>
            <p className="text-sm leading-relaxed text-white/75 max-w-xs">
              {brand?.tagline ||
                'Residential and commercial real estate sales, rentals, and property management.'}
            </p>
            <p className="text-xs leading-relaxed text-white/50">
              Demonstration property listings and sample profiles on this installation are clearly marked and do not represent verified company inventory.
            </p>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#E4C76B]">Marketplace</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li><Link to="/properties" className="hover:text-[#E4C76B] transition-colors">All Properties</Link></li>
              <li><Link to="/properties?listingType=sale" className="hover:text-[#E4C76B] transition-colors">Buy</Link></li>
              <li><Link to="/properties?listingType=rent" className="hover:text-[#E4C76B] transition-colors">Rent</Link></li>
              <li><Link to="/properties?listingType=commercial" className="hover:text-[#E4C76B] transition-colors">Commercial Space</Link></li>
              <li><Link to="/agents" className="hover:text-[#E4C76B] transition-colors">Agents</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#E4C76B]">Company</h3>
            <ul className="mt-4 space-y-2.5 text-sm text-white/75">
              <li><Link to="/about" className="hover:text-[#E4C76B] transition-colors">About Us</Link></li>
              <li><Link to="/services" className="hover:text-[#E4C76B] transition-colors">Services</Link></li>
              <li><Link to="/blog" className="hover:text-[#E4C76B] transition-colors">Market Guides</Link></li>
              <li><Link to="/contact" className="hover:text-[#E4C76B] transition-colors">Contact Us</Link></li>
              <li><Link to="/agent" className="hover:text-[#E4C76B] transition-colors">List Your Property</Link></li>
            </ul>
          </div>

          <div>
            <h3 className="text-sm font-semibold text-[#E4C76B]">Registered Office</h3>
            <ul className="mt-4 space-y-3 text-sm text-white/75">
              <li className="flex items-start gap-2.5">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C9A227]" />
                <span className="break-words min-w-0">
                  {brand?.officeAddress || 'Avenida da Liberdade, Nº 144, 2º Dto, 1250-146 Lisboa, Portugal'}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 shrink-0 text-[#C9A227]" />
                <span className="min-w-0 break-words">
                  {brand?.contactPhone ? (
                    brand.contactPhone
                  ) : (
                    <span className="text-white/50 italic">Awaiting confirmation</span>
                  )}
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 shrink-0 text-[#C9A227]" />
                <span className="min-w-0 break-all">
                  {brand?.contactEmail ? (
                    brand.contactEmail
                  ) : (
                    <span className="text-white/50 italic">Awaiting confirmation</span>
                  )}
                </span>
              </li>
              {brand?.businessHours && (
                <li className="flex items-center gap-2.5">
                  <Clock className="h-4 w-4 shrink-0 text-[#C9A227]" />
                  <span>{brand.businessHours}</span>
                </li>
              )}
              {brand?.googleBusinessProfileUrl && (
                <li className="pt-1">
                  <a
                    href={brand.googleBusinessProfileUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#E4C76B] hover:underline"
                  >
                    Google Business Profile <ExternalLink className="h-3 w-3" />
                  </a>
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-white/10 pt-6 text-xs text-white/55 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {siteName}. All rights reserved.</p>
          <div className="flex items-center gap-5">
            <Link to="/about" className="hover:text-[#E4C76B]">About</Link>
            <Link to="/contact" className="hover:text-[#E4C76B]">Contact</Link>
            <Link to="/admin" className="hover:text-[#E4C76B]">Administration</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
