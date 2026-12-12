import type { DrawingObject } from '@candlex/shared';
import { ArrowPrimitive } from './ArrowPrimitive';
import type { BaseDrawingPrimitive, PrimitiveContextProviders } from './BaseDrawingPrimitive';
import { CircleEllipsePrimitive } from './CircleEllipsePrimitive';
import { FibExtensionPrimitive } from './FibExtensionPrimitive';
import { FibRetracementPrimitive } from './FibRetracementPrimitive';
import { FreehandStrokePrimitive } from './FreehandStrokePrimitive';
import { LineToolsPrimitive } from './LineToolsPrimitive';
import { PathPrimitive } from './PathPrimitive';
import { PositionPrimitive } from './PositionPrimitive';
import { RectanglePrimitive } from './RectanglePrimitive';
import { ShapeAndCurvePrimitive } from './ShapeAndCurvePrimitive';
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
    case 'ray':
    case 'info_line':
    case 'extended_line':
    case 'trend_angle':
    case 'horizontal_line':
    case 'horizontal_ray':
    case 'crossline':
    case 'parallel_channel':
    case 'regression_trend':
      return new LineToolsPrimitive(drawing, isSelected, providers);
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
    case 'arrow_mark_up':
    case 'arrow_mark_down':
    case 'rotated_rectangle':
    case 'polyline':
    case 'triangle':
    case 'arc':
    case 'curve':
    case 'double_curve':
      return new ShapeAndCurvePrimitive(drawing, isSelected, providers);
  }
}
