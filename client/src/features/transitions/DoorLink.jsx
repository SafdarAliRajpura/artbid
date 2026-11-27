import { Link } from 'react-router';
import { isPlainClick, requestDoors } from './doors';

/** A Link that enters through the gallery doors. Modified clicks still open normally. */
export function DoorLink({ to, onClick, ...props }) {
  return (
    <Link
      to={to}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || !isPlainClick(event)) return;
        event.preventDefault();
        requestDoors(to);
      }}
      {...props}
    />
  );
}
