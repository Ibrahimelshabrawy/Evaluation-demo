import { Controller, Get, Param } from '@nestjs/common';
import { TeamService } from './team.service';

@Controller('teams')
export class TeamController {
  constructor(private readonly teamService: TeamService) {}

  @Get()
  async getTeams() {
    return this.teamService.findAll();
  }

  @Get(':id')
  async getTeam(@Param('id') id: string) {
    return this.teamService.findOne(id);
  }
}
