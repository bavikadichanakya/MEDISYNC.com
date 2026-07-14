import React, { useState, useEffect } from 'react';
import { Search, MapPin, ShoppingBag, Truck, Info, Loader } from 'lucide-react';
import BorderGlow from '../BorderGlow';
import ClickSpark from '../ClickSpark';
import HospitalMap from '../HospitalMap';
import { estimateMedicinePrices } from '../../lib/aiService';

export default function PharmacyView({ session }) {
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [searchResults, setSearchResults] = useState([]);
  const [selectedMedicine, setSelectedMedicine] = useState(null);
  
  const [userCoords, setUserCoords] = useState(null);
  const [userLocation, setUserLocation] = useState('');

  // Mock Medicine Database
  const medicineDB = {
    'paracetamol': [
      { id: 1, name: 'Paracetamol 650 mg', type: 'Generic' },
      { id: 2, name: 'Crocin 650', type: 'Brand' },
      { id: 3, name: 'Dolo 650', type: 'Brand' },
      { id: 4, name: 'Calpol 650', type: 'Brand' }
    ]
  };

  const [platformPrices, setPlatformPrices] = useState([]);
  const [isFetchingPrices, setIsFetchingPrices] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(async (position) => {
        const { latitude, longitude } = position.coords;
        setUserCoords({ lat: latitude, lng: longitude });
        
        try {
          const res = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}`);
          const data = await res.json();
          if (data && data.address) {
            const area = data.address.suburb || data.address.neighbourhood || data.address.city_district;
            const city = data.address.city || data.address.town || data.address.village;
            const parts = [];
            if (area) parts.push(area);
            if (city) parts.push(city);
            setUserLocation(parts.length > 0 ? parts.join(', ') : `Lat: ${latitude}, Lng: ${longitude}`);
          }
        } catch (e) {
          setUserLocation(`Lat: ${latitude}, Lng: ${longitude}`);
        }
      });
    }
  }, []);

  const handleSearch = (e) => {
    e.preventDefault();
    if (!searchQuery.trim()) return;
    
    setIsSearching(true);
    setSelectedMedicine(null);
    
    // Simulate API delay
    setTimeout(() => {
      const query = searchQuery.toLowerCase();
      if (query.includes('paracetamol') || query.includes('fever')) {
        setSearchResults(medicineDB['paracetamol']);
      } else {
        setSearchResults([
          { id: 101, name: `${searchQuery} 500mg`, type: 'Generic' },
          { id: 102, name: `${searchQuery} Plus`, type: 'Brand' }
        ]);
      }
      setIsSearching(false);
    }, 600);
  };

  const generateNearbyPharmacies = () => {
    const lat = userCoords?.lat || 28.6139;
    const lng = userCoords?.lng || 77.2090;
    
    return [
      { name: 'Apollo Pharmacy', lat: lat + 0.005, lng: lng + 0.005, distance: '0.8 km', stars: 5, url: 'https://www.apollopharmacy.in/', reviewSummary: 'Open Now • Delivery Available', userLocation },
      { name: 'MedPlus Pharmacy', lat: lat - 0.008, lng: lng + 0.002, distance: '1.2 km', stars: 4, url: 'https://www.medplusmart.com/', reviewSummary: 'Open Now • Delivery Available', userLocation },
      { name: 'Nearby Small Pharmacies', lat: lat + 0.012, lng: lng - 0.010, distance: '2.5 km', stars: 4, url: 'https://www.google.com/maps/search/Local+Pharmacy', reviewSummary: 'Closed (Opens at 9 AM)', userLocation }
    ];
  };

  return (
    <div className="dashboard-view pharmacy-view">
      <div className="view-header">
        <h2>Pharmacy & Medicines</h2>
        <p className="view-subtitle">Search medicines, compare prices, and order locally.</p>
      </div>

      <div className="pharmacy-search-container">
        <form onSubmit={handleSearch} className="pharmacy-search-form">
          <div className="search-input-wrapper">
            <Search size={20} className="search-icon" />
            <input 
              type="text" 
              placeholder="Search by medicine, brand, or condition (e.g., Fever, Paracetamol)..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pharmacy-search-input"
            />
          </div>
          <button type="submit" className="btn-primary" disabled={isSearching || !searchQuery.trim()}>
            {isSearching ? 'Searching...' : 'Search'}
          </button>
        </form>
      </div>

      {searchResults.length > 0 && !selectedMedicine && (
        <div className="search-results-section fade-in">
          <h3>Search Results for "{searchQuery}"</h3>
          <div className="medicine-cards-grid">
            {searchResults.map((med) => (
              <div key={med.id} className="medicine-card" onClick={async () => {
                setSelectedMedicine(med);
                setIsFetchingPrices(true);
                try {
                  const prices = await estimateMedicinePrices(med.name);
                  setPlatformPrices(prices);
                } catch(e) {
                  setPlatformPrices([]);
                } finally {
                  setIsFetchingPrices(false);
                }
              }}>
                <div className="med-icon">
                  <ShoppingBag size={24} />
                </div>
                <div className="med-details">
                  <h4>{med.name}</h4>
                  <span className={`med-badge ${med.type.toLowerCase()}`}>{med.type}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {selectedMedicine && (
        <div className="medicine-detail-section fade-in">
          <div className="detail-header">
            <h3>{selectedMedicine.name}</h3>
            <button className="btn-outline" onClick={() => setSelectedMedicine(null)}>← Back to Results</button>
          </div>
          
          <div className="price-comparison-card">
            <div className="card-header">
              <Info size={18} />
              <h4>Stock Availability</h4>
            </div>
            {isFetchingPrices ? (
              <div style={{ padding: '3rem', textAlign: 'center', color: 'var(--color-text-muted)' }}>
                <Loader size={32} className="spin" style={{ marginBottom: '1rem', color: 'var(--color-accent)' }} />
                <p>Checking stock availability across platforms...</p>
              </div>
            ) : (
              <table className="price-table">
                <thead>
                  <tr>
                    <th>Pharmacy Partner</th>
                    <th>Availability</th>
                    <th>Delivery</th>
                    <th>Action</th>
                  </tr>
                </thead>
                <tbody>
                  {platformPrices.map((store, idx) => (
                    <tr key={idx}>
                      <td>
                        <div className="store-name">
                          <MapPin size={14} />
                          {store.pharmacy}
                        </div>
                        <div className="store-rating">⭐ {store.rating}</div>
                      </td>
                      <td className="price-highlight" style={{ fontSize: '1.1rem', color: store.availability === 'Out of Stock' ? '#ef4444' : 'var(--color-accent)' }}>
                        {store.availability}
                      </td>
                      <td>
                        <div className="delivery-time">
                          <Truck size={14} />
                          {store.delivery}
                        </div>
                      </td>
                      <td>
                        <a 
                          href={
                            store.pharmacy.toLowerCase().includes('1mg') ? `https://www.1mg.com/search/all?name=${encodeURIComponent(selectedMedicine.name)}` :
                            store.pharmacy.toLowerCase().includes('apollo') ? `https://www.apollopharmacy.in/search-medicines/${encodeURIComponent(selectedMedicine.name)}` :
                            store.pharmacy.toLowerCase().includes('pharmeasy') ? `https://pharmeasy.in/search/all?name=${encodeURIComponent(selectedMedicine.name)}` :
                            '#'
                          }
                          target="_blank" 
                          rel="noopener noreferrer" 
                          className="btn-buy" 
                          style={{ margin: 0, textDecoration: 'none', display: 'inline-block' }}
                        >
                          Order Now
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      <div className="nearby-pharmacies-section" style={{ marginTop: '3rem' }}>
        <h3>Nearby Pharmacies</h3>
        <p className="section-desc">Find licensed pharmacies around your current location.</p>
        <HospitalMap hospitals={generateNearbyPharmacies()} actionText="Buy Medicines" />
      </div>
    </div>
  );
}
