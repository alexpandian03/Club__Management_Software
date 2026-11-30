import React, { useState } from 'react';
import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import Lightbox from '../components/common/Lightbox.jsx';

const LightboxWrapper = ({ photos }) => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div>
      <button
        type="button"
        id="trigger-btn"
        onClick={() => setIsOpen(true)}
      >
        Open Photo Lightbox
      </button>

      <Lightbox
        isOpen={isOpen}
        photos={photos}
        initialIndex={0}
        onClose={() => setIsOpen(false)}
      />
    </div>
  );
};

describe('Lightbox Accessible Dialog Suite', () => {
  const testPhotos = [
    'https://res.cloudinary.com/club_cloud/image/upload/img1.jpg',
    'https://res.cloudinary.com/club_cloud/image/upload/img2.jpg'
  ];

  it('opens dialog, closes on Escape key, and restores focus to the trigger element', async () => {
    render(<LightboxWrapper photos={testPhotos} />);

    const triggerBtn = screen.getByRole('button', { name: 'Open Photo Lightbox' });
    triggerBtn.focus();
    expect(document.activeElement).toBe(triggerBtn);

    // Open lightbox
    fireEvent.click(triggerBtn);

    // Dialog is visible
    const dialog = screen.getByRole('dialog', { name: 'Image lightbox' });
    expect(dialog).toBeInTheDocument();

    const image = screen.getByRole('img');
    expect(image).toHaveAttribute('src', testPhotos[0]);

    // Close on Escape
    fireEvent.keyDown(window, { key: 'Escape' });

    // Dialog is removed
    expect(screen.queryByRole('dialog', { name: 'Image lightbox' })).toBeNull();

    // Focus restored to the trigger button
    expect(document.activeElement).toBe(triggerBtn);
  });

  it('allows navigating between multiple images with Next/Prev and arrow keys', () => {
    render(<LightboxWrapper photos={testPhotos} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open Photo Lightbox' }));

    expect(screen.getByRole('img')).toHaveAttribute('src', testPhotos[0]);

    // Click next
    const nextBtn = screen.getByRole('button', { name: /Next image/i });
    fireEvent.click(nextBtn);

    expect(screen.getByRole('img')).toHaveAttribute('src', testPhotos[1]);

    // Arrow Left to go back
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(screen.getByRole('img')).toHaveAttribute('src', testPhotos[0]);
  });
});
