import NavBar from '../components/NavBar'
import Hero from '../components/Hero'
import Problem from '../components/Problem'
import Architecture from '../components/Architecture'
import Features from '../components/Features'
import Guide from '../components/Guide'
import Footer from '../components/Footer'

export default function Home() {
  return (
    <>
      <NavBar />
      <main>
        <Hero />
        <Problem />
        <Architecture />
        <Features />
        <Guide />
      </main>
      <Footer />
    </>
  )
}