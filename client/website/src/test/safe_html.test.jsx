import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import SafeHtml from '../components/common/SafeHtml.jsx';

describe('SafeHtml Public Sanitization Suite', () => {
  it('renders allowed TipTap semantic tags properly', () => {
    const rawHtml = '<p>Community service initiative with <strong>bold text</strong>, <em>italic text</em>, and a <u>underline</u>.</p>';
    const { container } = render(<SafeHtml html={rawHtml} />);

    expect(container.querySelector('strong')).toBeInTheDocument();
    expect(container.querySelector('em')).toBeInTheDocument();
    expect(container.querySelector('u')).toBeInTheDocument();
    expect(container.textContent).toContain('Community service initiative with bold text, italic text, and a underline.');
  });

  it('strips script tags, iframe tags, and inline event handlers', () => {
    const maliciousHtml = `
      <p>Clean text</p>
      <script>alert("pwned")</script>
      <iframe src="https://attacker.com"></iframe>
      <button onclick="stealCookies()">Click me</button>
      <img src="x" onerror="evilCode()" />
    `;

    const { container } = render(<SafeHtml html={maliciousHtml} />);

    expect(container.querySelector('script')).toBeNull();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.querySelector('button')).toBeNull();
    // Image with invalid src is removed
    expect(container.querySelector('img')).toBeNull();
    expect(container.innerHTML).not.toContain('onclick');
    expect(container.innerHTML).not.toContain('onerror');
    expect(container.innerHTML).not.toContain('alert');
    expect(container.textContent).toContain('Clean text');
  });

  it('permits images ONLY from Cloudinary domain and removes foreign images', () => {
    const cloudName = import.meta.env.VITE_CLOUDINARY_CLOUD_NAME || 'club_cloud';
    const htmlWithImages = `
      <p>Project photos:</p>
      <img src="https://res.cloudinary.com/${cloudName}/image/upload/v1234/project.jpg" alt="Valid Cloudinary Photo" />
      <img src="https://attacker.com/malicious.jpg" alt="Foreign Host Image" />
      <img src="https://res.cloudinary.com/other_account/image/upload/photo.jpg" alt="Other Cloudinary Account" />
    `;

    const { container } = render(<SafeHtml html={htmlWithImages} />);
    const images = container.querySelectorAll('img');

    // Only the authorized Cloudinary image should remain
    expect(images.length).toBe(1);
    expect(images[0].getAttribute('src')).toBe(`https://res.cloudinary.com/${cloudName}/image/upload/v1234/project.jpg`);
    expect(images[0].getAttribute('alt')).toBe('Valid Cloudinary Photo');
  });

  it('strips javascript: and data: links while preserving safe http, https, and mailto links', () => {
    const htmlWithLinks = `
      <p>Links:</p>
      <a href="javascript:alert(1)">Exploit Link</a>
      <a href="data:text/html,<script>alert(1)</script>">Data Link</a>
      <a href="https://example.org">Safe External Link</a>
      <a href="mailto:info@rotary.org">Safe Mailto Link</a>
    `;

    const { container } = render(<SafeHtml html={htmlWithLinks} />);
    const links = container.querySelectorAll('a');

    // The javascript: and data: links must have their href stripped or removed
    const validLinks = Array.from(links).filter((a) => a.hasAttribute('href'));
    expect(validLinks.length).toBe(2);

    const externalLink = Array.from(links).find((a) => a.textContent === 'Safe External Link');
    expect(externalLink).toHaveAttribute('href', 'https://example.org');
    expect(externalLink).toHaveAttribute('target', '_blank');
    expect(externalLink).toHaveAttribute('rel', 'noopener noreferrer');

    const mailtoLink = Array.from(links).find((a) => a.textContent === 'Safe Mailto Link');
    expect(mailtoLink).toHaveAttribute('href', 'mailto:info@rotary.org');
    expect(mailtoLink).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('strips all style attributes from elements', () => {
    const htmlWithStyles = '<p style="color: red; font-size: 50px;">Styled Paragraph</p><span style="position: fixed;">Span</span>';
    const { container } = render(<SafeHtml html={htmlWithStyles} />);

    expect(container.querySelector('[style]')).toBeNull();
    expect(container.innerHTML).not.toContain('color: red');
  });

  it('renders null when html is null, undefined, or empty', () => {
    const { container: c1 } = render(<SafeHtml html="" />);
    expect(c1.firstChild).toBeNull();

    const { container: c2 } = render(<SafeHtml html={null} />);
    expect(c2.firstChild).toBeNull();

    const { container: c3 } = render(<SafeHtml html={undefined} />);
    expect(c3.firstChild).toBeNull();
  });
});
