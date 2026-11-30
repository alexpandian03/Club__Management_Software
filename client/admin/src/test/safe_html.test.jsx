import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SafeHtml from '../components/common/SafeHtml.jsx';

describe('SafeHtml Component Sanitization Suite', () => {
  it('renders allowed TipTap semantic tags properly', () => {
    const validHtml = `
      <h2>Project Heading</h2>
      <p>This is a <strong>strong</strong> paragraph with <em>italic</em> and <u>underline</u>.</p>
      <ul><li>Item 1</li><li>Item 2</li></ul>
      <blockquote>Community service quote</blockquote>
    `;

    const { container } = render(<SafeHtml html={validHtml} />);

    expect(screen.getByText('Project Heading')).toBeInTheDocument();
    expect(screen.getByText('strong')).toBeInTheDocument();
    expect(screen.getByText('Item 1')).toBeInTheDocument();
    expect(screen.getByText('Community service quote')).toBeInTheDocument();
    expect(container.querySelector('h2')).toBeInTheDocument();
    expect(container.querySelector('ul')).toBeInTheDocument();
    expect(container.querySelector('blockquote')).toBeInTheDocument();
  });

  it('strips script tags, iframe tags, and inline event handlers', () => {
    const maliciousHtml = `
      <p>Safe Text</p>
      <script>alert('xss')</script>
      <iframe src="https://attacker.com"></iframe>
      <img src="https://res.cloudinary.com/myclub/image/upload/v1/pic.jpg" onerror="alert(1)" alt="Safe Photo" />
      <button onclick="alert('hack')">Malicious Button</button>
    `;

    const { container } = render(<SafeHtml html={maliciousHtml} />);

    expect(screen.getByText('Safe Text')).toBeInTheDocument();
    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('button')).toBeNull();

    const img = container.querySelector('img');
    expect(img).toBeInTheDocument();
    expect(img.getAttribute('onerror')).toBeNull();
  });

  it('permits images ONLY from Cloudinary domain and removes non-Cloudinary images', () => {
    const htmlWithImages = `
      <p>Image check</p>
      <img id="valid-img" src="https://res.cloudinary.com/test_cloud/image/upload/v1/valid.jpg" alt="Valid Image" />
      <img id="invalid-img" src="https://evil.com/attacker.png" alt="Invalid Image" />
      <img id="http-img" src="http://res.cloudinary.com/test_cloud/image/upload/v1/insecure.jpg" alt="Insecure Image" />
    `;

    const { container } = render(<SafeHtml html={htmlWithImages} />);

    const images = container.querySelectorAll('img');
    expect(images.length).toBe(1);
    expect(images[0].getAttribute('src')).toBe('https://res.cloudinary.com/test_cloud/image/upload/v1/valid.jpg');
    expect(container.querySelector('#invalid-img')).toBeNull();
  });

  it('enforces rel="noopener noreferrer" and target="_blank" on external hyperlinks', () => {
    const linkHtml = `
      <p><a href="https://example.org">External Link</a> and <a href="mailto:contact@club.org">Email Link</a></p>
    `;

    const { container } = render(<SafeHtml html={linkHtml} />);

    const links = container.querySelectorAll('a');
    expect(links.length).toBe(2);

    const extLink = links[0];
    expect(extLink.getAttribute('href')).toBe('https://example.org');
    expect(extLink.getAttribute('target')).toBe('_blank');
    expect(extLink.getAttribute('rel')).toContain('noopener');
    expect(extLink.getAttribute('rel')).toContain('noreferrer');
  });

  it('renders nothing when html is null, undefined, or empty', () => {
    const { container: c1 } = render(<SafeHtml html={null} />);
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(<SafeHtml html="" />);
    expect(c2.firstChild).toBeNull();
  });
});
