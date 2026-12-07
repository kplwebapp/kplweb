import { useMemo, useRef, useState } from 'react'
import SlickCarousel from 'react-slick'
import type { CustomArrowProps, Settings } from 'react-slick'
import { Badge } from 'react-bootstrap'
import { Link } from 'react-router-dom'
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome'
import { faChevronLeft, faChevronRight, faPause, faPlay } from '@fortawesome/free-solid-svg-icons'
import { usePrefersReducedMotion } from '@/hooks/usePrefersReducedMotion'
import heroImage from '@/assets/hero.png'
import 'slick-carousel/slick/slick.css'
import 'slick-carousel/slick/slick-theme.css'
import './BannerSection.scss'

const Slider =
  typeof SlickCarousel === 'function'
    ? SlickCarousel
    : (SlickCarousel as { default: typeof SlickCarousel }).default

const slides = [
  {
    id: 1,
    title: 'Welcome to KPL',
    description: 'Catch the latest action, stats, and highlights from the league.',
    accent: 'Live Matches',
    imageUrl: heroImage,
    ctaText: 'View Live Scores',
    ctaHref: '/live-scores',
  },
  {
    id: 2,
    title: 'Match Day Preview',
    description: 'All the fixtures, squads, and match predictions in one place.',
    accent: 'Upcoming Clash',
    imageUrl: 'https://placehold.co/1920x600/1e3a8a/ffffff?text=Match+Day+Preview',
    ctaText: 'See Fixtures',
    ctaHref: '/fixtures',
  },
  {
    id: 3,
    title: 'Top Performers',
    description: 'Track the best runs, wickets, and star players from the season.',
    accent: 'Player Spotlight',
    imageUrl: 'https://placehold.co/1920x600/2563eb/ffffff?text=Top+Performers',
    ctaText: 'View Statistics',
    ctaHref: '/statistics',
  },
]

function PrevArrow({ className, style, onClick }: CustomArrowProps) {
  return (
    <button
      type="button"
      className={`${className ?? ''} banner-arrow`.trim()}
      style={style}
      onClick={onClick}
      aria-label="Previous slide"
    >
      <FontAwesomeIcon icon={faChevronLeft} aria-hidden />
    </button>
  )
}

function NextArrow({ className, style, onClick }: CustomArrowProps) {
  return (
    <button
      type="button"
      className={`${className ?? ''} banner-arrow`.trim()}
      style={style}
      onClick={onClick}
      aria-label="Next slide"
    >
      <FontAwesomeIcon icon={faChevronRight} aria-hidden />
    </button>
  )
}

const BannerSection = () => {
  const reducedMotion = usePrefersReducedMotion()
  const sliderRef = useRef<SlickCarousel | null>(null)
  const [playing, setPlaying] = useState(!reducedMotion)
  const [slideIndex, setSlideIndex] = useState(0)

  const settings: Settings = useMemo(
    () => ({
      dots: true,
      infinite: true,
      speed: reducedMotion ? 0 : 600,
      slidesToShow: 1,
      slidesToScroll: 1,
      autoplay: playing && !reducedMotion,
      autoplaySpeed: 5000,
      fade: !reducedMotion,
      cssEase: 'ease-in-out',
      arrows: true,
      pauseOnHover: true,
      pauseOnFocus: true,
      accessibility: true,
      prevArrow: <PrevArrow />,
      nextArrow: <NextArrow />,
      beforeChange: (_current: number, next: number) => setSlideIndex(next),
      responsive: [
        {
          breakpoint: 768,
          settings: {
            arrows: false,
          },
        },
      ],
    }),
    [playing, reducedMotion],
  )

  const togglePlay = () => {
    const slider = sliderRef.current
    if (!slider) return
    if (playing) {
      slider.slickPause()
      setPlaying(false)
    } else {
      slider.slickPlay()
      setPlaying(true)
    }
  }

  return (
    <section className="banner-section" aria-roledescription="carousel" aria-label="Featured highlights">
      <div className="banner-section__controls">
        <button
          type="button"
          className="banner-section__playback"
          onClick={togglePlay}
          aria-label={playing ? 'Pause carousel' : 'Play carousel'}
          aria-pressed={playing}
        >
          <FontAwesomeIcon icon={playing ? faPause : faPlay} aria-hidden />
          <span className="visually-hidden">{playing ? 'Pause' : 'Play'} slideshow</span>
        </button>
        <span className="visually-hidden" aria-live="polite">
          Slide {slideIndex + 1} of {slides.length}
        </span>
      </div>
      <Slider ref={sliderRef} {...settings} className="banner-slider">
        {slides.map((slide, index) => (
          <div key={slide.id} aria-hidden={index !== slideIndex}>
            <div className="hero-slide">
              <img src={slide.imageUrl} alt="" className="hero-slide-image" aria-hidden="true" />
              <div className="hero-slide-overlay" aria-hidden="true" />
              <div className="hero-slide-content">
                <Badge bg="light" text="dark" className="hero-badge mb-3">
                  {slide.accent}
                </Badge>
                {index === 0 ? <h1>{slide.title}</h1> : <h2 className="h1">{slide.title}</h2>}
                <p>{slide.description}</p>
                <Link to={slide.ctaHref} className="btn btn-light btn-lg hero-cta">
                  {slide.ctaText}
                </Link>
              </div>
            </div>
          </div>
        ))}
      </Slider>
    </section>
  )
}

export default BannerSection
