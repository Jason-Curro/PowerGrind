import React from 'react';
import { Spinner } from 'react-bootstrap';

const LoadingSpinner = ({ size = 'lg', text = 'Loading...', overlay = false }) => {
  const spinnerContent = (
    <div className="loading-container">
      <div className="text-center">
        <Spinner 
          animation="border" 
          variant="primary" 
          size={size}
          role="status"
          aria-hidden="true"
        />
        {text && <div className="loading-text">{text}</div>}
      </div>
    </div>
  );

  if (overlay) {
    return (
      <div 
        className="position-fixed top-0 start-0 w-100 h-100 d-flex align-items-center justify-content-center"
        style={{ 
          backgroundColor: 'rgba(255, 255, 255, 0.8)', 
          zIndex: 9999 
        }}
      >
        {spinnerContent}
      </div>
    );
  }

  return spinnerContent;
};

export default LoadingSpinner;