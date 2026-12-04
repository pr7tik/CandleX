import type { DrawingObject } from '@candlex/shared';
import { ArrowPrimitive } from './ArrowPrimitive';
import type { BaseDrawingPrimitive, PrimitiveContextProviders } from './BaseDrawingPrimitive';
import { CircleEllipsePrimitive } from './CircleEllipsePrimitive';
import { FibExtensionPrimitive } from './FibExtensionPrimitive';
import { FibRetracementPrimitive } from './FibRetracementPrimitive';
import { FreehandStrokePrimitive } from './FreehandStrokePrimitive';
import { PathPrimitive } from './PathPrimitive';
import { PositionPrimitive } from './PositionPrimitive';
import { RectanglePrimitive } from './RectanglePrimitive';
import { TextAnnotationPrimitive } from './TextAnnotationPrimitive';
import { TrendlinePrimitive } from './TrendlinePrimitive';
import { VerticalLinePrimitive } from './VerticalLinePrimitive';

export function createDrawingPrimitive(
  drawing: DrawingObject,
  isSelected: boolean,
  providers: PrimitiveContextProviders,
): BaseDrawingPrimitive {
  switch (drawing.toolType) {
    case 'trendline':
      return new TrendlinePrimitive(drawing, isSelected, providers);
    case 'vertical_line':
      return new VerticalLinePrimitive(drawing, isSelected, providers);
    case 'rectangle':
      return new RectanglePrimitive(drawing, isSelected, providers);
    case 'fib_retracement':
      return new FibRetracementPrimitive(drawing, isSelected, providers);
    case 'fib_extension':
      return new FibExtensionPrimitive(drawing, isSelected, providers);
    case 'long_position':
    case 'short_position':
      return new PositionPrimitive(drawing, isSelected, providers);
    case 'text':
      return new TextAnnotationPrimitive(drawing, isSelected, providers);
    case 'brush':
    case 'highlighter':
      return new FreehandStrokePrimitive(drawing, isSelected, providers);
    case 'arrow':
    case 'arrow_marker':
      return new ArrowPrimitive(drawing, isSelected, providers);
    case 'path':
      return new PathPrimitive(drawing, isSelected, providers);
    case 'circle':
    case 'ellipse':
      return new CircleEllipsePrimitive(drawing, isSelected, providers);
  }
}
