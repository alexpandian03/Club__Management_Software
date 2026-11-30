import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import GoogleMapBlock from '../components/common/GoogleMapBlock.jsx';

describe('GoogleMapBlock Component', () => {
  it('renders a sandboxed, lazy-loaded iframe ONLY when the URL starts with https://www.google.com/maps/embed', () => {
    const embedUrl = 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d12345!2d77.5946!3d12.9716';
    const { container } = render(<GoogleMapBlock url={embedUrl} address="MG Road, Bangalore" />);

    const iframe = container.querySelector('iframe');
    expect(iframe).toBeInTheDocument();
    expect(iframe).toHaveAttribute('src', embedUrl);
    expect(iframe).toHaveAttribute('loading', 'lazy');
    expect(iframe).toHaveAttribute('sandbox', 'allow-scripts allow-same-origin');
    expect(iframe).toHaveAttribute('title', 'Club Location Map');
  });

  it('renders a plain external link when URL is a valid Google Maps link but NOT an embed', () => {
    const standardMapsUrl = 'https://maps.google.com/?q=Rotary+Club+Bangalore';
    render(<GoogleMapBlock url={standardMapsUrl} address="Rotary Center, Bangalore" />);

    // Should NOT render an iframe
    expect(document.querySelector('iframe')).toBeNull();

    // Should render a safe link
    const link = screen.getByRole('link', { name: /Open Map/i });
    expect(link).toBeInTheDocument();
    expect(link).toHaveAttribute('href', standardMapsUrl);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('renders nothing when URL is invalid or uses javascript: scheme', () => {
    const { container: c1 } = render(<GoogleMapBlock url="javascript:alert(1)" />);
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(<GoogleMapBlock url="" />);
    expect(c2.firstChild).toBeNull();

    const { container: c3 } = render(<GoogleMapBlock url={null} />);
    expect(c3.firstChild).toBeNull();
  });
});
